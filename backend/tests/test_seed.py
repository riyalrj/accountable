"""Sample data: R-RUN-5, R-RUN-6, spec 3.10."""

import itertools
from collections import Counter
from datetime import date, datetime, timedelta

import pytest
from sqlalchemy import func, select

from backend import clock, db, seed
from backend.services import dashboard as figures
from backend.stages import STAGES
from backend.tests.conftest import NOW, TODAY


@pytest.fixture
def loaded(test_db):
    seed.load()


def rows(table):
    with db.transaction(write=False) as conn:
        return [dict(r) for r in conn.execute(select(table)).mappings()]


def test_counts_are_close_to_the_spec(loaded):
    orgs, people, deals, acts = (rows(t) for t in (db.organizations, db.contacts, db.deals, db.activities))
    assert 20 <= len(orgs) <= 28
    assert 60 <= len(people) <= 80
    assert 50 <= len(deals) <= 70
    assert 200 <= len(acts) <= 300
    assert len({o["industry"] for o in orgs}) >= 8
    statuses = Counter(p["status"] for p in people)
    assert 20 <= statuses["lead"] <= 30
    assert 10 <= statuses["qualified"] <= 20
    assert 25 <= statuses["customer"] <= 35
    assert 3 <= sum(1 for p in people if p["organization_id"] is None) <= 7


def test_deals_cover_every_stage_with_exactly_four_late(loaded):
    deals = rows(db.deals)
    stages = Counter(d["stage"] for d in deals)
    assert set(stages) == set(STAGES)
    assert 18 <= stages["won"] <= 26
    assert 6 <= stages["lost"] <= 12
    late = [d for d in deals if d["stage"] in STAGES[:4] and d["close_date"] < TODAY]
    assert len(late) == 4
    assert all(5_000 <= d["value"] <= 150_000 for d in deals)


def test_follow_ups(loaded):
    open_ups = [a for a in rows(db.activities) if a["follow_up_date"] and not a["done"]]
    overdue = [a for a in open_ups if a["follow_up_date"] < TODAY]
    soon = [a for a in open_ups if TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=7)]
    later = [a for a in open_ups if a["follow_up_date"] > TODAY + timedelta(days=7)]
    assert 3 <= len(overdue) <= 5
    assert 5 <= len(soon) <= 7
    assert 1 <= len(later) <= 5
    assert sum(1 for a in rows(db.activities) if a["done"]) > 20


def test_one_to_three_won_deals_every_month(loaded):
    won = [(d["close_date"], d["value"]) for d in rows(db.deals) if d["stage"] == "won"]
    months = figures.monthly_won(won, figures.month_starts(TODAY))
    assert all(1 <= m["count"] <= 3 for m in months), months
    first_half = sum(m["revenue"] for m in months[:6])
    second_half = sum(m["revenue"] for m in months[6:])
    assert second_half > first_half  # trending up


def test_won_deals_contacts_are_customers_with_their_entries(loaded):
    people = {p["id"]: p for p in rows(db.contacts)}
    entries = Counter(s["contact_id"] for s in rows(db.status_changes))
    won = [d for d in rows(db.deals) if d["stage"] == "won" and d["contact_id"]]
    assert won
    for deal in won:
        assert people[deal["contact_id"]]["status"] == "customer"
        assert entries[deal["contact_id"]] >= 1


def test_every_deal_has_a_valid_history(loaded):
    history: dict[int, list[dict]] = {}
    for change in sorted(rows(db.stage_changes), key=lambda c: (c["changed_at"], c["id"])):
        history.setdefault(change["deal_id"], []).append(change)
    for deal in rows(db.deals):
        changes = history.get(deal["id"], [])
        if deal["stage"] == "new":
            assert changes == []
            continue
        assert changes, deal["name"]
        assert changes[0]["from_stage"] == "new"
        for before, after in itertools.pairwise(changes):
            assert before["to_stage"] == after["from_stage"]
        assert changes[-1]["to_stage"] == deal["stage"]
        times = [c["changed_at"] for c in changes]
        assert times == sorted(times)
        assert deal["created_at"] <= times[0] <= NOW
        if deal["stage"] in ("won", "lost"):
            assert times[-1] >= clock.start_of_local_day(deal["close_date"])


def test_nothing_is_in_the_future(loaded):
    for table, column in [
        (db.activities, "occurred_at"),
        (db.stage_changes, "changed_at"),
        (db.status_changes, "changed_at"),
        (db.deals, "created_at"),
        (db.contacts, "created_at"),
    ]:
        assert max(r[column] for r in rows(table)) <= NOW


def test_the_same_seed_gives_the_same_names(test_db):
    seed.load()
    first = [d["name"] for d in rows(db.deals)] + [c["name"] for c in rows(db.contacts)]
    seed.load()
    second = [d["name"] for d in rows(db.deals)] + [c["name"] for c in rows(db.contacts)]
    assert first == second


def test_loading_on_another_day_shifts_the_dates(test_db, monkeypatch):
    seed.load()
    before = {d["name"]: d["close_date"] for d in rows(db.deals)}
    ups_before = sorted(a["follow_up_date"] for a in rows(db.activities) if a["follow_up_date"])
    monkeypatch.setattr(clock, "today", lambda: TODAY + timedelta(days=10))
    monkeypatch.setattr(clock, "now", lambda: NOW + timedelta(days=10))
    seed.load()
    after = {d["name"]: d["close_date"] for d in rows(db.deals)}
    ups_after = sorted(a["follow_up_date"] for a in rows(db.activities) if a["follow_up_date"])
    assert {name: d + timedelta(days=10) for name, d in before.items()} == after
    assert [d + timedelta(days=10) for d in ups_before] == ups_after


def test_reseeding_works_while_another_connection_is_open(test_db, client):
    client.post("/api/organizations", json={"name": "Added before the reset"})
    with db.engine().connect() as reader:
        reader.execute(select(func.count()).select_from(db.organizations)).scalar_one()
        seed.load()
    names = [o["name"] for o in rows(db.organizations)]
    assert "Added before the reset" not in names
    assert len(names) == len(seed.ORGANIZATIONS)
    assert client.get("/api/organizations").json()["total"] == len(seed.ORGANIZATIONS)


def test_the_command_prints_its_counts(test_db, capsys):
    assert seed.main([]) == 0
    out = capsys.readouterr().out
    assert "24 organizations" in out and "70 contacts" in out
    assert str(test_db) in out


def test_dates_are_dates_and_times():
    d = seed.Dates()
    assert d.day(-1) == date(2026, 12, 7)
    assert isinstance(d.at(-1, 600), datetime)
    assert d.at(0, 23 * 60 + 59) <= NOW
