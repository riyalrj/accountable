"""Each test gets its own database file, a TestClient and today fixed at Nov 29, 2026."""

from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db
from accountable.main import app

TODAY = date(2026, 11, 29)


@pytest.fixture(autouse=True)
def db_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    clock.set_today(TODAY)
    yield path
    clock.set_today(None)
    db.dispose_engines()


def create_empty_tables() -> None:
    with db.write_connection() as connection, connection.begin():
        db.create_tables(connection)


@pytest.fixture
def client(db_file: Path) -> Iterator[TestClient]:
    """A client on an empty database. The tables exist, so startup adds no sample data."""
    create_empty_tables()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def seeded_client(db_file: Path) -> Iterator[TestClient]:
    """A client on a new database, which startup fills with the sample data."""
    with TestClient(app) as test_client:
        yield test_client


class Api:
    """Small helpers that add records through the API and check they saved."""

    def __init__(self, client: TestClient):
        self.client = client

    def _post(self, path: str, body: dict[str, Any]) -> dict[str, Any]:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, name: str = "Halden Foods", **fields: Any) -> dict[str, Any]:
        return self._post("/api/organizations", {"name": name, **fields})

    def contact(self, name: str = "Maya Chen", **fields: Any) -> dict[str, Any]:
        return self._post("/api/contacts", {"name": name, **fields})

    def deal(self, organization_id: int, name: str = "Renewal", value: int = 10000, **fields: Any) -> dict[str, Any]:
        return self._post("/api/deals", {"name": name, "organization_id": organization_id, "value": value, **fields})

    def activity(self, description: str = "Called them", **fields: Any) -> dict[str, Any]:
        return self._post("/api/activities", {"description": description, **fields})


@pytest.fixture
def api(client: TestClient) -> Api:
    return Api(client)
