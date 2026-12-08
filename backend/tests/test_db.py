"""The database: foreign keys, the activity check, startup and isolation
(R-RUN-4, R-RUN-7)."""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert
from sqlalchemy.exc import IntegrityError

from backend import db, settings
from backend.main import app


def test_foreign_keys_are_on_for_every_connection(client):
    for _ in range(3):
        with db.transaction(write=False) as conn:
            assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
    db.dispose_all()
    with db.transaction(write=False) as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


@pytest.mark.parametrize("contact, deal", [(None, None), ("contact", "deal")])
def test_activity_needs_exactly_one_of_contact_and_deal(make, contact, deal):
    contact_id = make.contact()["id"] if contact else None
    deal_id = make.deal()["id"] if deal else None
    now = datetime(2026, 12, 8, 10)
    with pytest.raises(IntegrityError), db.transaction() as conn:
        conn.execute(
            insert(db.activities).values(
                type="note",
                contact_id=contact_id,
                deal_id=deal_id,
                description="x",
                occurred_at=now,
                done=False,
                created_at=now,
                updated_at=now,
            )
        )


def test_a_new_database_gets_tables_and_sample_data(test_db):
    assert not test_db.exists()
    with TestClient(app) as client:
        assert client.get("/api/organizations").json()["total"] > 20
        assert client.get("/api/deals").json()["total"] > 50


def test_an_existing_database_is_not_seeded_again(test_db):
    with TestClient(app) as client:
        before = client.get("/api/organizations").json()["total"]
        client.post("/api/organizations", json={"name": "Kept Ltd"})
    db.dispose_all()
    with TestClient(app) as client:
        assert client.get("/api/organizations").json()["total"] == before + 1
        assert client.get("/api/organizations", params={"q": "Kept Ltd"}).json()["total"] == 1


def test_an_empty_existing_database_stays_empty(client):
    assert client.get("/api/organizations").json()["total"] == 0


def test_tests_never_use_the_users_database(test_db):
    assert settings.db_path() == test_db
    assert settings.db_path() != settings.DEFAULT_DB
    assert "data" not in settings.db_path().parts[-2:-1]
