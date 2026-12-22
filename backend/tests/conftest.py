"""Set-up shared by the backend's tests.

Each test gets a database of its own, signed in as Alex Rivera, and a clock stopped at 2:32 PM on
December 18, 2026 in the team's time zone, the day the mockups show.

The team is in New York here, which is neither this computer's zone nor UTC, so a date worked out
in the wrong zone shows. The Supabase settings are set to values that can't work, so anything that
used them would fail.
"""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from backend import clock
from backend.app import create_app
from backend.commands import replace_everything
from backend.teammates import ALEX, LocalSignIn

TEAM_TIME_ZONE = "America/New_York"
UNUSABLE = {
    "DATABASE_URL": "postgresql://nobody:wrong@unreachable.invalid:1/nothing",
    "SUPABASE_URL": "https://unreachable.invalid",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_nothing",
}


@pytest.fixture(autouse=True)
def away_from_supabase(monkeypatch):
    for name, value in UNUSABLE.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", TEAM_TIME_ZONE)


@pytest.fixture(autouse=True)
def set_clock(monkeypatch, away_from_supabase):
    """Moves the clock: set_clock(2027, 1, 1, 0, 1) is one minute past midnight on New Year's Day,
    in the team's time zone."""

    def set_to(*moment):
        stopped_at = datetime(*moment, tzinfo=clock.time_zone())
        monkeypatch.setattr(clock, "now", lambda: stopped_at)

    set_to(2026, 12, 18, 14, 32)
    return set_to


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "accountable.db"


class Api(TestClient):
    """The app's API, with shortcuts for adding and reading records."""

    def sign_in_as(self, user_id: str | None) -> None:
        """A made-up teammate's id, or None to sign out."""
        if user_id is None:
            self.headers.pop("Authorization", None)
        else:
            self.headers["Authorization"] = f"Bearer {user_id}"

    def add(self, kind: str, **values) -> dict:
        response = self.post(f"/api/{kind}", json=values)
        assert response.status_code == 201, response.json()
        return response.json()

    def read(self, address: str):
        response = self.get(f"/api/{address}")
        assert response.status_code == 200, response.json()
        return response.json()

    def change(self, address: str, **values) -> dict:
        response = self.patch(f"/api/{address}", json=values)
        assert response.status_code == 200, response.json()
        return response.json()

    def move(self, deal: dict, stage: str, position: int = 0) -> dict:
        address = f"/api/deals/{deal['id']}/move"
        response = self.post(address, json={"stage": stage, "position": position})
        assert response.status_code == 200, response.json()
        return response.json()

    def column(self, stage: str) -> list[str]:
        """The names of the deals at a stage, from the top, after checking their places."""
        there = [deal for deal in self.read("deals") if deal["stage"] == stage]
        there.sort(key=lambda deal: deal["position"])
        assert [deal["position"] for deal in there] == list(range(len(there)))
        return [deal["name"] for deal in there]


def start(db_path) -> Api:
    client = Api(
        create_app(db_path, LocalSignIn()),
        base_url="http://localhost",
        raise_server_exceptions=False,
    )
    client.sign_in_as(ALEX)
    return client


@pytest.fixture
def api(db_path):
    """The app with no records in it, and the three teammates."""
    replace_everything(db_path, with_sample_data=False)
    with start(db_path) as client:
        yield client


@pytest.fixture
def sample_api(db_path):
    """The app the first time it starts, with the sample data."""
    with start(db_path) as client:
        yield client
