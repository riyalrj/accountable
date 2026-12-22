"""The connection to the database, and bringing its tables up to date when the app starts.

The local app and the tests use a SQLite file. The shared app uses Postgres on Supabase. Both go
through SQLAlchemy Core, and Alembic's migrations in backend/migrations/ make and change the tables.
"""

import sqlite3
import threading
from collections.abc import Generator
from contextlib import contextmanager
from enum import Enum
from pathlib import Path
from typing import Annotated

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from fastapi import Depends, Request
from sqlalchemy import URL, Connection, create_engine, event, inspect, make_url, text

from backend import copies, sample_data
from backend.tables import metadata

MIGRATIONS = Path(__file__).resolve().parent / "migrations"
ACCOUNTABLE_TABLES = set(metadata.tables)
# Any number will do, as long as nothing else using the database picks the same one.
WRITING = 734_281_905
# Supabase's free plan allows 15 connections, and Render may run two copies while it swaps them.
CONNECTIONS = 5
ENCRYPTED = {"require", "verify-ca", "verify-full"}
THIS_COMPUTER = {"localhost", "127.0.0.1", "::1"}


class CantStart(Exception):
    """The app can't start, for a reason a person can act on."""


class Tables(Enum):
    NEW = "none of Accountable's tables yet"
    BEHIND = "tables from an earlier version"
    CURRENT = "up to date"


class Database:
    def __init__(self, address: Path | str):
        """`address` is a SQLite file, or the address of a Postgres database."""
        is_postgres = isinstance(address, str) and address.startswith(("postgres:", "postgresql"))
        if is_postgres:
            self.path = None
            self._engine = create_engine(
                postgres_url(str(address)),
                pool_size=CONNECTIONS,
                max_overflow=0,
                # Supabase closes connections that sit unused, so each one is checked first.
                pool_pre_ping=True,
            )
        else:
            self.path = Path(address)
            # With autocommit off, changing the tables and filling them succeed or fail together.
            self._engine = create_engine(
                URL.create("sqlite", database=str(self.path)), connect_args={"autocommit": False}
            )
            event.listen(self._engine, "connect", _protect_links)
        self._writing = threading.Lock()

    @property
    def is_postgres(self) -> bool:
        return self.path is None

    def read(self) -> Connection:
        return self._engine.connect()

    @contextmanager
    def write(self) -> Generator[Connection]:
        """Everything done with this connection is saved together, or not at all.

        Only one at a time, so two quick moves can't mix up the order of the cards. On Postgres the
        database makes every copy of the backend wait its turn, even on another computer.
        """
        with self._writing, self._engine.begin() as connection:
            if self.is_postgres:
                connection.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": WRITING})
            yield connection

    def prepare(self) -> Path | None:
        """Brings the tables up to date, and adds the sample data if there were none.

        It's one save, so a start that fails part way leaves nothing behind. A SQLite file whose
        tables need changing is copied first. Returns where the copy is, if there is one.
        """
        copy = None
        with self.write() as connection:
            before = tables_in(connection)
            if before is Tables.BEHIND and self.path is not None:
                try:
                    copy = copies.save_copy(self.path)
                except (OSError, sqlite3.Error) as error:
                    raise CantStart(
                        f"A copy of your data couldn't be saved, so nothing was changed. ({error})"
                    ) from error
            if before is not Tables.CURRENT:
                try:
                    upgrade(connection)
                except Exception as error:
                    raise CantStart(
                        f"The tables couldn't be brought up to date, so nothing was changed. ({error})"
                    ) from error
            if before is Tables.NEW:
                sample_data.load(connection)
        return copy

    def close(self) -> None:
        self._engine.dispose()


def postgres_url(address: str) -> URL:
    """Supabase gives an address starting postgresql://, which SQLAlchemy takes for another driver.

    The connection is always encrypted, unless the database is on this computer.
    """
    url = make_url(address.replace("postgres://", "postgresql://", 1))
    url = url.set(drivername="postgresql+psycopg")
    if url.host not in THIS_COMPUTER and url.query.get("sslmode") not in ENCRYPTED:
        url = url.update_query_dict({"sslmode": "require"})
    return url


def migrations(connection: Connection | None = None) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    config.attributes["connection"] = connection
    return config


def tables_in(connection: Connection) -> Tables:
    """Whether the database is new, behind or up to date. Refuses one from a newer version."""
    script = ScriptDirectory.from_config(migrations())
    known = {revision.revision for revision in script.walk_revisions()}
    current = set(MigrationContext.configure(connection).get_current_heads())
    if current - known:
        raise CantStart(
            "This database was made by a newer version of Accountable, so this one can't use it. "
            "Update Accountable, or point it at another database."
        )
    if current == set(script.get_heads()):
        return Tables.CURRENT
    has_tables = ACCOUNTABLE_TABLES & set(inspect(connection).get_table_names())
    return Tables.BEHIND if current or has_tables else Tables.NEW


def upgrade(connection: Connection) -> None:
    command.upgrade(migrations(connection), "head")


def protect_every_table(connection: Connection) -> None:
    """Turns on row-level security for every table that doesn't have it, Alembic's own included.

    With no rule that lets anyone in, the publishable key can't read a table through Supabase. The
    backend connects as the tables' owner, which the rules don't apply to. env.py runs this after
    any migration on Postgres, so a table that a later migration adds is covered too.
    """
    unprotected = connection.scalars(
        text(
            "SELECT tablename FROM pg_tables "
            "WHERE schemaname = current_schema() AND NOT rowsecurity"
        )
    )
    for table in list(unprotected):
        quoted = connection.dialect.identifier_preparer.quote(table)
        connection.execute(text(f"ALTER TABLE {quoted} ENABLE ROW LEVEL SECURITY"))


def _protect_links(connection, _) -> None:
    """SQLite leaves foreign keys off for each new connection, and ignores the setting if it's sent
    inside a transaction, so autocommit is on for this one line."""
    connection.autocommit = True
    connection.execute("PRAGMA foreign_keys=ON")
    connection.autocommit = False


def get_database(request: Request) -> Database:
    return request.app.state.database


Db = Annotated[Database, Depends(get_database)]
