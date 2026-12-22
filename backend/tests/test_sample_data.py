"""S1 to S5 in docs/specs/data-commands.md, with the sample data loaded on awkward days."""

import re
from collections import Counter
from datetime import date, timedelta

import pytest
from sqlalchemy import select

from backend import clock
from backend.db import Database
from backend.figures import last_12_months
from backend.stages import OPEN_STAGES, STAGES
from backend.tables import metadata

DAYS = {
    "the day in the mockups": (2026, 12, 18, 14, 32),
    "the 1st of a month": (2026, 10, 1, 9, 0),
    "the last day of a month": (2027, 4, 30, 17, 0),
    "January 1": (2027, 1, 1, 12, 0),
    "February 29": (2028, 2, 29, 8, 15),
    "one minute past midnight": (2027, 3, 1, 0, 1),
}


def load(path) -> dict[str, list[dict]]:
    database = Database(path)
    database.prepare()
    with database.read() as connection:
        tables = {
            table.name: [dict(row) for row in connection.execute(select(table)).mappings()]
            for table in metadata.sorted_tables
        }
    database.close()
    return tables


@pytest.fixture(params=DAYS.values(), ids=list(DAYS))
def data(request, set_clock, db_path):
    set_clock(*request.param)
    return load(db_path)


def test_how_many_there_are(data):
    assert len(data["organizations"]) == 20
    assert len({organization["industry"] for organization in data["organizations"]}) >= 6
    assert len(data["contacts"]) == 45
    assert len(data["deals"]) == 62
    assert 140 <= len(data["activities"]) <= 160
    assert [person["name"] for person in data["people"]] == [
        "Alex Rivera",
        "Jordan Lee",
        "Sam Whitfield",
    ]


def test_every_status_and_stage_appears(data):
    assert {contact["status"] for contact in data["contacts"]} == {"lead", "qualified", "customer"}
    assert {deal["stage"] for deal in data["deals"]} == set(STAGES)


def test_there_is_a_win_in_each_of_the_last_12_months(data):
    won_in = {deal["close_date"][:7] for deal in data["deals"] if deal["stage"] == "Won"}
    assert won_in == set(last_12_months(clock.today().isoformat()))


def test_some_open_deals_are_late_and_others_close_in_the_coming_months(data):
    today = clock.today().isoformat()
    closing = [deal["close_date"] for deal in data["deals"] if deal["stage"] in OPEN_STAGES]
    assert sum(day < today for day in closing) == 4
    assert max(closing) > (clock.today() + timedelta(days=60)).isoformat()


def test_follow_ups_are_overdue_due_today_and_coming_up(data):
    to_do = [
        a["follow_up_date"] for a in data["activities"] if a["follow_up_date"] and not a["done"]
    ]
    days = Counter((date.fromisoformat(day) - clock.today()).days for day in to_do)
    assert (days[-4], days[-3], days[-1], days[0], days[3]) == (1, 1, 1, 2, 1)


def test_nothing_that_has_happened_is_in_the_future(data):
    now, today = clock.stamp(clock.now()), clock.today().isoformat()
    times = [
        row[field]
        for rows in data.values()
        for row in rows
        for field in ("created_at", "updated_at", "happened_at", "changed_at")
        if field in row
    ]
    assert max(times) <= now
    assert all(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", time) for time in times)
    closed = [deal["close_date"] for deal in data["deals"] if deal["stage"] not in OPEN_STAGES]
    assert max(closed) <= today


def test_stage_changes_lead_to_where_each_deal_is_now(data):
    for deal in data["deals"]:
        changes = [c for c in data["stage_changes"] if c["deal_id"] == deal["id"]]
        changes.sort(key=lambda change: change["changed_at"])
        stage = "New"
        for change in changes:
            assert change["from_stage"] == stage
            assert change["changed_at"] > deal["created_at"]
            stage = change["to_stage"]
        assert stage == deal["stage"]
        if deal["stage"] not in OPEN_STAGES:
            assert clock.team_day(changes[-1]["changed_at"]) == deal["close_date"]


def test_the_main_contact_of_a_won_deal_is_a_customer(data):
    status = {contact["id"]: contact["status"] for contact in data["contacts"]}
    assert {status[d["contact_id"]] for d in data["deals"] if d["stage"] == "Won"} == {"customer"}


def test_the_records_are_the_same_every_time(data, set_clock, tmp_path):
    set_clock(2029, 6, 15, 10, 0)
    again = load(tmp_path / "again.db")
    dates = {
        "created_at",
        "updated_at",
        "happened_at",
        "changed_at",
        "follow_up_date",
        "close_date",
    }
    for name, rows in data.items():
        for first, second in zip(rows, again[name], strict=True):
            assert {field for field in first if first[field] != second[field]} <= dates


def test_nobody_real_can_be_reached(data):
    for organization in data["organizations"]:
        assert re.fullmatch(r"https://[a-z]+\.example", organization["website"])
    for contact in data["contacts"]:
        if contact["email"]:
            assert re.fullmatch(r"[a-z.]+@[a-z]+\.example", contact["email"])
        if contact["phone"]:
            assert re.fullmatch(r"\(\d{3}\) 555-01\d\d", contact["phone"])
    phones = [contact["phone"] for contact in data["contacts"] if contact["phone"]]
    assert len(phones) == len(set(phones))


def test_the_teammates_added_the_records_between_them(data):
    """S5: and some were last changed by a different one."""
    teammates = {person["id"] for person in data["people"]}
    for name in ("organizations", "contacts", "deals", "activities"):
        rows = data[name]
        assert {row["created_by"] for row in rows} == teammates
        assert all(row["updated_at"] >= row["created_at"] for row in rows)
        if name != "activities":
            assert any(row["updated_by"] != row["created_by"] for row in rows)
    assert {change["changed_by"] for change in data["stage_changes"]} == teammates


def test_a_deals_last_change_is_its_last_move(data):
    for deal in data["deals"]:
        moves = [c for c in data["stage_changes"] if c["deal_id"] == deal["id"]]
        last = max(moves, key=lambda change: change["changed_at"], default=None)
        if last is None:
            assert (deal["updated_at"], deal["updated_by"]) == (
                deal["created_at"],
                deal["created_by"],
            )
        else:
            assert (deal["updated_at"], deal["updated_by"]) == (
                last["changed_at"],
                last["changed_by"],
            )
