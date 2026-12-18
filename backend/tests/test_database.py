"""The connection settings, and what the first start does."""

import pytest
from sqlalchemy import func, insert, select, text
from sqlalchemy.exc import IntegrityError

from backend import sample_data
from backend.commands import replace_everything
from backend.db import Database
from backend.tables import activities, contacts, deals, metadata, organizations

NOW = "2026-12-18T09:00:00.000Z"


@pytest.fixture
def database(db_path):
    database = Database(db_path)
    yield database
    database.close()


def count(database, table) -> int:
    with database.read() as connection:
        return connection.scalar(select(func.count()).select_from(table))


def test_links_are_protected_on_every_connection(database):
    with database.read() as first, database.read() as second:
        for connection in (first, second):
            assert connection.scalar(text("PRAGMA foreign_keys")) == 1


def test_the_database_refuses_a_broken_link(database):
    with database.write() as connection:
        metadata.create_all(connection)
    with pytest.raises(IntegrityError), database.write() as connection:
        values = {"name": "A", "organization_id": 99, "status": "lead", "created_at": NOW}
        connection.execute(insert(contacts).values(values))


@pytest.mark.parametrize("links", [{}, {"contact_id": 1, "deal_id": 1}])
def test_an_activity_belongs_to_exactly_one_record(database, links):
    database.prepare()
    values = {"type": "note", "description": "A", "happened_at": NOW, "created_at": NOW}
    with pytest.raises(IntegrityError, match="CHECK"), database.write() as connection:
        connection.execute(insert(activities).values(values | links))


def test_a_new_database_gets_the_sample_data(database):
    database.prepare()
    assert count(database, deals) == len(sample_data.DEALS)


def test_later_starts_leave_the_data_alone(database):
    database.prepare()
    with database.write() as connection:
        connection.execute(organizations.delete())
    database.prepare()
    assert count(database, organizations) == 0
    assert count(database, deals) == len(sample_data.DEALS)


def test_a_cleared_database_stays_empty(database, db_path):
    replace_everything(db_path, with_sample_data=False)
    database.prepare()
    assert [count(database, table) for table in metadata.sorted_tables] == [0] * 5


def test_a_first_start_that_fails_part_way_can_start_again(database, monkeypatch):
    real_load = sample_data.load

    def fail_at_the_end(connection):
        real_load(connection)
        raise RuntimeError("The power went off")

    monkeypatch.setattr(sample_data, "load", fail_at_the_end)
    with pytest.raises(RuntimeError):
        database.prepare()

    monkeypatch.setattr(sample_data, "load", real_load)
    database.prepare()
    assert count(database, deals) == len(sample_data.DEALS)


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_an_id_is_never_used_twice(api, kind):
    values = {"name": "First"} | ({"value": 1} if kind == "deals" else {})
    first = api.add(kind, **values)
    api.delete(f"/api/{kind}/{first['id']}")
    assert api.add(kind, **values)["id"] > first["id"]
