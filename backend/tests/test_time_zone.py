"""The team's time zone decides what day it is, whatever the server's zone or UTC's.

Python can only change the computer's own zone before it starts on Windows, so one test starts a
second Python with its zone moved. The others put the team and UTC on different days, and another
checks that nothing in the backend asks for the computer's zone at all.
"""

import ast
import os
import subprocess
import sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from backend.settings import REPO_ROOT, time_zone

AHEAD = "Pacific/Kiritimati"  # UTC+14
BEHIND = "Pacific/Pago_Pago"  # UTC-11
# UTC-11, written so Windows and Linux both understand it, with the opposite sign to the usual one
SERVER_ZONE = "XXX+11"


def test_the_team_is_in_india_unless_a_test_says_otherwise(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TIME_ZONE")
    assert time_zone().key == "Asia/Kolkata"


def zone_less_calls(source: str) -> list[str]:
    """Calls that would use the computer's own zone: astimezone() with nothing in it, today(),
    now() and fromtimestamp() without a zone, and the time module's local time. The app's own
    clock.now() and clock.today() are fine."""
    found = []
    for node in ast.walk(ast.parse(source)):
        if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)):
            continue
        name, given = node.func.attr, len(node.args) + len(node.keywords)
        on = node.func.value.id if isinstance(node.func.value, ast.Name) else None
        if (
            (name == "astimezone" and given == 0)
            or (on in ("date", "datetime") and name == "today")
            or (on == "datetime" and name == "now" and given == 0)
            or (on in ("date", "datetime") and name == "fromtimestamp" and given < 2)
            or (on == "time" and name in ("localtime", "mktime", "ctime"))
        ):
            found.append(f"line {node.lineno}: {ast.unparse(node)}")
    return found


def test_nothing_in_the_backend_asks_for_the_computers_zone():
    backend = REPO_ROOT / "backend"
    files = [path for path in backend.rglob("*.py") if "tests" not in path.parts]
    assert len(files) > 20
    found = {str(path.relative_to(backend)): zone_less_calls(path.read_text()) for path in files}
    assert {path: calls for path, calls in found.items() if calls} == {}


@pytest.mark.parametrize(
    "call",
    [
        "moment.astimezone()",
        "date.today()",
        "datetime.today()",
        "datetime.now()",
        "datetime.fromtimestamp(0)",
        "time.localtime()",
    ],
)
def test_the_check_finds_each_kind_of_call(call):
    assert zone_less_calls(f"x = {call}")


@pytest.mark.parametrize(
    "call", ["moment.astimezone(zone)", "datetime.now(UTC)", "clock.now()", "clock.today()"]
)
def test_the_check_leaves_calls_with_a_zone_alone(call):
    assert zone_less_calls(f"x = {call}") == []


def test_a_server_in_another_zone_still_uses_the_teams_day():
    """The team, the server and UTC on three different days."""
    script = (
        "from datetime import datetime; from backend import clock; "
        "print(datetime.now().astimezone().utcoffset().total_seconds() / 3600); "
        "print(clock.team_day('2026-12-31T10:30:00Z')); print(clock.today())"
    )
    settings = {"TZ": SERVER_ZONE, "ACCOUNTABLE_TIME_ZONE": AHEAD}
    finished = subprocess.run(
        [sys.executable, "-c", script],
        env=os.environ | settings,
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    server_offset, team_day, today = finished.stdout.split()
    # The server's own clock says it's 11:30 PM on December 30, and UTC says December 31.
    assert float(server_offset) == -11
    assert team_day == "2027-01-01"
    assert today == datetime.now(ZoneInfo(AHEAD)).date().isoformat()


@pytest.fixture
def team_in(monkeypatch, set_clock):
    def move_to(zone: str, *moment) -> None:
        monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", zone)
        set_clock(*moment)

    return move_to


@pytest.mark.parametrize(
    ("zone", "moment", "day"),
    [
        (AHEAD, (2027, 1, 1, 0, 30), "2027-01-01"),  # December 31 in UTC
        (BEHIND, (2026, 12, 31, 23, 30), "2026-12-31"),  # January 1 in UTC
    ],
)
class TestOnTheTeamsDay:
    def test_a_win_closes_on_the_teams_day(self, api, team_in, zone, moment, day):
        team_in(zone, *moment)
        deal = api.add("deals", name="Scanners", value=1)
        assert api.move(deal, "Won")["deal"]["close_date"] == day
        assert api.add("deals", name="Labels", value=1, stage="Lost")["close_date"] == day

    def test_only_the_teams_today_can_be_a_close_date(self, api, team_in, zone, moment, day):
        team_in(zone, *moment)
        tomorrow = (date.fromisoformat(day) + timedelta(days=1)).isoformat()
        response = api.post(
            "/api/deals", json={"name": "A", "value": 1, "stage": "Won"} | {"close_date": tomorrow}
        )
        assert response.json()["fields"] == {
            "close_date": "A won or lost deal can't close in the future."
        }
        assert api.add("deals", name="B", value=1, stage="Won", close_date=day)

    def test_a_win_falls_in_the_teams_month(self, api, team_in, zone, moment, day):
        team_in(zone, *moment)
        api.move(api.add("deals", name="Scanners", value=500), "Won")
        months = api.read("dashboard")["months"]
        assert months[-1] == {"month": day[:7], "revenue": 500, "deals": 1}

    def test_undo_still_works_just_after_the_teams_midnight(
        self, api, team_in, set_clock, zone, moment, day
    ):
        """The move's day in UTC isn't the team's, so Undo has to compare the team's."""
        team_in(zone, *moment)
        moved = api.move(api.add("deals", name="Scanners", value=1), "Won")
        *hour, minute = moment
        set_clock(*hour, minute + 2)
        response = api.post(f"/api/stage-changes/{moved['stage_change_id']}/undo")
        assert response.status_code == 200, response.json()
        assert response.json()["stage"] == "New"


def test_sample_data_times_are_in_the_teams_zone(monkeypatch, set_clock, db_path):
    """Its times of day are the team's, such as the wins at 11:20 AM."""
    from backend.tests.test_sample_data import load

    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", AHEAD)
    set_clock(2026, 12, 18, 14, 32)
    moves = load(db_path)["stage_changes"]
    wins = [change["changed_at"] for change in moves if change["to_stage"] == "Won"]
    zone = ZoneInfo(AHEAD)
    assert {datetime.fromisoformat(win).astimezone(zone).strftime("%H:%M") for win in wins} == {
        "11:20"
    }
