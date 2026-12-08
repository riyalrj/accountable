"""Shared test setup.

Every test gets a new temporary database file and a clock fixed at Tuesday,
Dec 8, 2026, 10:00 local time. The user's database is never touched (R-RUN-7).
"""

import os
import tempfile
from datetime import date, datetime
from pathlib import Path

# Before the app is imported, point the settings away from data/accountable.db.
os.environ["ACCOUNTABLE_DB"] = str(Path(tempfile.gettempdir()) / "accountable-pytest-guard.db")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import update  # noqa: E402

from backend import clock, db, settings  # noqa: E402
from backend.main import app  # noqa: E402

TODAY = date(2026, 12, 8)
NOW = clock.local_to_utc(datetime(2026, 12, 8, 10, 0))


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    monkeypatch.setattr(clock, "now", lambda: NOW)


@pytest.fixture(autouse=True)
def test_db(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    assert settings.db_path() != settings.DEFAULT_DB
    yield path
    db.dispose_all()


@pytest.fixture
def client(test_db):
    # Tables exist already, so the app starts empty instead of seeding.
    db.create_tables()
    with TestClient(app) as test_client:
        yield test_client


def set_row(table, row_id: int, **values) -> None:
    """Change columns the API doesn't let you set, such as created_at."""
    with db.transaction() as conn:
        conn.execute(update(table).where(table.c.id == row_id).values(**values))


class Make:
    """Small factories that make records through the API."""

    def __init__(self, client: TestClient) -> None:
        self.client = client
        self.n = 0

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def _name(self, prefix: str) -> str:
        self.n += 1
        return f"{prefix} {self.n}"

    def org(self, **fields) -> dict:
        fields.setdefault("name", self._name("Org"))
        return self._post("/api/organizations", fields)

    def contact(self, **fields) -> dict:
        fields.setdefault("name", self._name("Person"))
        return self._post("/api/contacts", fields)

    def deal(self, **fields) -> dict:
        fields.setdefault("name", self._name("Deal"))
        if "organization_id" not in fields:
            fields["organization_id"] = self.org()["id"]
        fields.setdefault("value", 10_000)
        return self._post("/api/deals", fields)

    def activity(self, **fields) -> dict:
        fields.setdefault("type", "note")
        fields.setdefault("description", self._name("Did something"))
        return self._post("/api/activities", fields)


@pytest.fixture
def make(client) -> Make:
    return Make(client)
