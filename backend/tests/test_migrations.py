"""R3 and C5: bringing the tables up to date, keeping what's in them.

`before_sign_in.sql` is a database as the version before sign-in left it, made with that version's
tables.py. Its ids have gaps, some fields are blank, and deal 1 was won on the board at 2 PM on
December 18, so that move can still be undone.
"""

import json
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest
from sqlalchemy import QueuePool, create_engine

from backend import __main__ as local_app
from backend import clock, copies, db
from backend.db import CantStart, Database, postgres_url, protect_every_table
from backend.tables import metadata
from backend.tests.conftest import start

OLD_DATABASE = Path(__file__).with_name("before_sign_in.sql")
OLD_TABLES = ["organizations", "contacts", "deals", "activities", "stage_changes"]


def raw(path: Path, query: str) -> list[tuple]:
    with closing(sqlite3.connect(path)) as connection:
        return connection.execute(query).fetchall()


def schema(path: Path) -> set[tuple]:
    """Every table and index, with the SQL that makes it, rules included."""
    return set(
        raw(
            path,
            "SELECT type, name, sql FROM sqlite_master "
            "WHERE name NOT IN ('sqlite_sequence', 'alembic_version') "
            "AND name NOT LIKE 'sqlite_autoindex%'",
        )
    )


def rows(path: Path, table: str) -> list[dict]:
    with closing(sqlite3.connect(path)) as connection:
        connection.row_factory = sqlite3.Row
        return [dict(row) for row in connection.execute(f"SELECT * FROM {table} ORDER BY id")]


@pytest.fixture
def old(db_path) -> Path:
    with closing(sqlite3.connect(db_path)) as connection:
        connection.executescript(OLD_DATABASE.read_text(encoding="utf-8"))
    return db_path


@pytest.fixture
def made_by_tables_py(tmp_path) -> set[tuple]:
    path = tmp_path / "tables.db"
    engine = create_engine(f"sqlite:///{path}")
    metadata.create_all(engine)
    engine.dispose()
    return schema(path)


def prepare(path: Path) -> Path | None:
    database = Database(path)
    try:
        return database.prepare()
    finally:
        database.close()


class TestAnOlderDatabase:
    def test_every_old_value_is_the_same(self, old):
        before = {table: rows(old, table) for table in OLD_TABLES}
        prepare(old)
        for table in OLD_TABLES:
            after = rows(old, table)
            assert len(after) == len(before[table]) > 0
            for was, now in zip(before[table], after, strict=True):
                if table == "stage_changes" and was["before"] is not None:
                    assert json.loads(now.pop("before")) == json.loads(was.pop("before"))
                assert was.items() <= now.items()

    def test_everything_is_credited_to_alex_rivera(self, old):
        prepare(old)
        assert raw(old, "SELECT id, user_id, name FROM people") == [
            (1, "made-up-alex", "Alex Rivera"),
            (2, "made-up-jordan", "Jordan Lee"),
            (3, "made-up-sam", "Sam Whitfield"),
        ]
        for table in OLD_TABLES[:4]:
            for row in rows(old, table):
                assert (row["created_by"], row["updated_by"]) == (1, 1)
                assert row["updated_at"] == row["created_at"]
        assert {row["changed_by"] for row in rows(old, "stage_changes")} == {1}

    def test_the_tables_match_tables_py(self, old, made_by_tables_py):
        prepare(old)
        assert schema(old) == made_by_tables_py

    def test_ids_already_used_arent_used_again(self, old, set_clock):
        prepare(old)
        with start(old) as api:
            assert api.add("organizations", name="Next")["id"] == 6
            assert api.add("contacts", name="Next")["id"] == 5
            assert api.add("deals", name="Next", value=1)["id"] == 6
            assert api.add("activities", type="note", description="A", deal_id=2)["id"] == 5

    def test_the_win_can_still_be_undone(self, old, set_clock):
        set_clock(2026, 12, 18, 14, 10)
        prepare(old)
        with start(old) as api:
            assert api.post("/api/stage-changes/3/undo").status_code == 200
            deal = api.read("deals/1")
            assert (deal["stage"], deal["probability"], deal["close_date"]) == (
                "Proposal",
                55,
                "2027-01-15",
            )
            assert api.read("contacts/1")["status"] == "qualified"
            assert deal["updated_by_name"] == "Alex Rivera"

    def test_a_copy_is_saved_first_and_its_place_printed(self, old, capsys):
        local_app.prepare(Database(old))
        printed = capsys.readouterr().out
        assert "a copy of your data was saved first" in printed
        copy = Path(printed.split("It's in ")[1].strip())
        assert copy.parent == old.parent / "backups"
        assert {name for (name,) in raw(copy, "SELECT name FROM sqlite_master")} >= set(OLD_TABLES)
        assert "people" not in {name for (name,) in raw(copy, "SELECT name FROM sqlite_master")}

    def test_if_the_copy_fails_nothing_changes_and_the_app_doesnt_start(self, old, monkeypatch):
        before = schema(old)

        def disk_is_full(_):
            raise OSError("No space left on device")

        monkeypatch.setattr(copies, "save_copy", disk_is_full)
        with pytest.raises(SystemExit, match="copy of your data couldn't be saved.*No space left"):
            local_app.prepare(Database(old))
        assert schema(old) == before

    def test_if_the_migration_fails_nothing_changes(self, old, monkeypatch):
        """It fails after the old tables have been dropped."""
        before = schema(old), rows(old, "deals")

        def the_power_goes_off():
            raise RuntimeError("The power went off")

        monkeypatch.setattr(copies, "save_copy", lambda path: path)
        monkeypatch.setattr(clock, "now", the_power_goes_off)
        with pytest.raises(CantStart, match="couldn't be brought up to date.*power went off"):
            prepare(old)
        assert (schema(old), rows(old, "deals")) == before


class TestANewDatabase:
    def test_the_tables_match_tables_py(self, db_path, made_by_tables_py):
        prepare(db_path)
        assert schema(db_path) == made_by_tables_py

    def test_starting_again_changes_nothing(self, db_path):
        assert prepare(db_path) is None
        before = schema(db_path), rows(db_path, "deals"), rows(db_path, "people")
        assert prepare(db_path) is None
        assert (schema(db_path), rows(db_path, "deals"), rows(db_path, "people")) == before
        assert not (db_path.parent / "backups").exists()

    def test_one_from_a_newer_version_is_refused_with_the_reason(self, db_path, capsys):
        prepare(db_path)
        with closing(sqlite3.connect(db_path)) as connection, connection:
            connection.execute("UPDATE alembic_version SET version_num = '9999'")
        with pytest.raises(SystemExit, match="made by a newer version of Accountable"):
            local_app.prepare(Database(db_path))


class TestPostgres:
    @pytest.mark.parametrize(
        ("given", "host"),
        [
            (
                "postgresql://postgres.abc:pw@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
                "aws",
            ),
            (
                "postgres://postgres.abc:pw@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
                "aws",
            ),
            ("postgresql://u:pw@db.example:5432/postgres?sslmode=disable", "db.example"),
        ],
    )
    def test_the_address_is_one_psycopg_takes_with_encryption(self, given, host):
        url = postgres_url(given)
        assert url.drivername == "postgresql+psycopg"
        assert str(url.host).startswith(host)
        assert url.password == "pw"
        assert url.query["sslmode"] == "require"

    def test_a_stricter_kind_of_encryption_is_kept(self):
        url = postgres_url("postgresql://u:pw@db.example/postgres?sslmode=verify-full")
        assert url.query["sslmode"] == "verify-full"

    def test_a_database_on_this_computer_needs_no_encryption(self):
        assert "sslmode" not in postgres_url("postgresql://u:pw@localhost:54329/postgres").query

    def test_security_is_turned_on_for_every_table_that_doesnt_have_it(self):
        sent = []

        class Connection:
            dialect = create_engine("postgresql+psycopg://").dialect

            def scalars(self, query):
                sent.append(str(query))
                return iter(["people", "alembic_version", "a table"])

            def execute(self, query):
                sent.append(str(query))

        protect_every_table(Connection())  # ty: ignore[invalid-argument-type]
        assert "NOT rowsecurity" in sent[0]
        assert sent[1:] == [
            "ALTER TABLE people ENABLE ROW LEVEL SECURITY",
            "ALTER TABLE alembic_version ENABLE ROW LEVEL SECURITY",
            'ALTER TABLE "a table" ENABLE ROW LEVEL SECURITY',
        ]

    def test_writers_take_turns_on_postgres(self, monkeypatch):
        """Each save asks Postgres to wait for any other copy of the backend that's saving."""
        database = Database("postgresql://u:pw@localhost:1/postgres")
        sent = []

        class Begun:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return False

            def execute(self, query, values=None):
                sent.append((str(query), values))

        monkeypatch.setattr(database._engine, "begin", Begun)
        with database.write():
            pass
        assert sent == [("SELECT pg_advisory_xact_lock(:key)", {"key": db.WRITING})]
        pool = database._engine.pool
        assert isinstance(pool, QueuePool)
        assert (pool.size(), pool._max_overflow) == (5, 0)
        database.close()
