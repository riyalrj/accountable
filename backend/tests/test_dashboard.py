"""Dashboard figures on hand-worked data: R-DASH-1 to R-DASH-7, decision 4.

The clock is fixed at Tuesday, Dec 8, 2026, so the 12 months are Jan to Dec 2026.
"""

from datetime import date, datetime

import pytest

from backend import db
from backend.services import dashboard as figures
from backend.tests.conftest import set_row


@pytest.fixture
def worked(make, client):
    """Every figure below is worked out by hand from these deals."""
    # Open deals
    make.deal(name="O1", stage="new", value=10_000)
    make.deal(name="O2", stage="qualified", value=20_000)
    make.deal(name="O3", stage="proposal", value=3, close_date="2026-12-01")  # late
    make.deal(name="O4", stage="negotiation", value=50_000)
    # Won
    w1 = make.deal(name="W1", stage="won", value=100_000, close_date="2025-12-31")
    set_row(db.deals, w1["id"], created_at=datetime(2025, 6, 1))  # before the 12 months
    make.deal(name="W2", stage="won", value=10_000, close_date="2026-01-15")
    make.deal(name="W3", stage="won", value=20_000, close_date="2026-11-30")
    make.deal(name="W4", stage="won", value=30_000, close_date="2026-12-01")
    w5 = make.deal(name="W5", stage="new", value=5_000)
    client.patch(f"/api/deals/{w5['id']}", json={"stage": "won"})  # closes today
    # Lost
    l1 = make.deal(name="L1", stage="new", value=8_000)
    for stage in ("qualified", "proposal"):
        client.patch(f"/api/deals/{l1['id']}", json={"stage": stage})
    client.patch(f"/api/deals/{l1['id']}", json={"stage": "lost", "close_date": "2026-06-10"})
    make.deal(name="L2", stage="lost", value=4_000, close_date="2025-12-31")
    return client.get("/api/dashboard").json()


def test_the_12_months(worked):
    months = worked["months"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    by_month = {m["month"]: (m["revenue"], m["count"]) for m in months}
    assert by_month["2026-01"] == (10_000, 1)
    assert by_month["2026-11"] == (20_000, 1)  # Nov 30
    assert by_month["2026-12"] == (35_000, 2)  # Dec 1 and today
    assert sum(m["count"] for m in months) == 4  # Dec 31, 2025 is left out
    assert worked["year"] == {"revenue": 65_000, "count": 4}


def test_the_headline_figures(worked):
    assert worked["open"] == {"count": 4, "value": 80_003, "expected": 43_502}
    assert worked["stages"] == [
        {"stage": "new", "count": 1, "value": 10_000, "expected": 1_000},
        {"stage": "qualified", "count": 1, "value": 20_000, "expected": 5_000},
        {"stage": "proposal", "count": 1, "value": 3, "expected": 2},
        {"stage": "negotiation", "count": 1, "value": 50_000, "expected": 37_500},
    ]
    assert worked["won_this_month"] == {"value": 35_000, "count": 2}
    assert worked["win_rate"] == {"won": 4, "lost": 1, "rate": 0.8}


def test_the_win_rate_is_null_with_no_closed_deals(make, client):
    make.deal(stage="new")
    rate = client.get("/api/dashboard").json()["win_rate"]
    assert rate == {"won": 0, "lost": 0, "rate": None}


def test_the_funnel(worked):
    steps = {s["stage"]: s for s in worked["funnel"]}
    assert [s["stage"] for s in worked["funnel"]] == ["new", "qualified", "proposal", "negotiation", "won"]
    # O4 (Negotiation) counts at four steps; L1 counts up to Proposal, from its
    # history; W1 was created before the 12 months; L2 reached no stage.
    assert (steps["new"]["value"], steps["new"]["count"]) == (153_003, 9)
    assert (steps["qualified"]["value"], steps["qualified"]["count"]) == (143_003, 8)
    assert (steps["proposal"]["value"], steps["proposal"]["count"]) == (123_003, 7)
    assert (steps["negotiation"]["value"], steps["negotiation"]["count"]) == (115_000, 5)
    assert (steps["won"]["value"], steps["won"]["count"]) == (65_000, 4)
    assert steps["new"]["carried_on"] == pytest.approx(143_003 / 153_003)
    assert steps["negotiation"]["carried_on"] == pytest.approx(65_000 / 115_000)
    assert steps["won"]["carried_on"] is None


def test_the_alert_counts(worked):
    assert worked["alerts"]["late"] == 1


@pytest.fixture
def follow_ups(make):
    person = make.contact(name="Priya")
    deal = make.deal(name="Northwind renewal")

    def add(description, due, done=False, on_deal=False, occurred="2026-11-20T10:00:00Z"):
        target = {"deal_id": deal["id"]} if on_deal else {"contact_id": person["id"]}
        make.activity(description=description, follow_up_date=due, done=done,
                      occurred_at=occurred, **target)

    add("Overdue later", "2026-12-07", occurred="2026-12-05T10:00:00Z")
    add("Overdue first", "2026-12-01", on_deal=True)
    add("Today", "2026-12-08")
    add("Last day of the week", "2026-12-15")
    add("Day eight", "2026-12-16")
    add("Far off", "2027-02-01")
    add("Already done", "2026-12-02", done=True)
    make.activity(contact_id=person["id"], description="No follow-up")


def test_follow_ups(follow_ups, client):
    data = client.get("/api/dashboard").json()
    groups = data["follow_ups"]
    assert [f["description"] for f in groups["overdue"]] == ["Overdue first", "Overdue later"]
    assert [f["description"] for f in groups["today"]] == ["Today"]
    assert [f["description"] for f in groups["week"]] == ["Last day of the week"]
    assert groups["later"] == 2
    assert groups["overdue"][0]["deal"]["name"] == "Northwind renewal"
    assert groups["overdue"][1]["contact"]["name"] == "Priya"
    assert data["alerts"]["overdue"] == 2


def test_a_follow_up_marked_done_leaves_the_list(follow_ups, client):
    first = client.get("/api/dashboard").json()["follow_ups"]["today"][0]
    client.patch(f"/api/activities/{first['id']}", json={"done": True})
    assert client.get("/api/dashboard").json()["follow_ups"]["today"] == []


def test_recent_activity_is_the_10_newest_across_three_kinds(make, client):
    person = make.contact(name="Elena Ruiz")
    for day in range(1, 13):
        make.activity(contact_id=person["id"], description=f"Day {day}",
                      occurred_at=f"2026-11-{day:02d}T10:00:00Z")
    make.activity(contact_id=person["id"], description="Future", occurred_at="2026-12-20T10:00:00Z")
    deal = make.deal(name="Bramble records", contact_id=person["id"], stage="negotiation")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})  # stage and status change now

    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert [r["kind"] for r in recent[:2]] == ["status_change", "stage_change"]
    assert recent[0]["contact"]["name"] == "Elena Ruiz"
    assert recent[0]["deal"]["name"] == "Bramble records"
    assert [r["description"] for r in recent[2:]] == [f"Day {d}" for d in range(12, 4, -1)]
    assert all(r["description"] != "Future" for r in recent)
    times = [r["at"] for r in recent]
    assert times == sorted(times, reverse=True)


def test_figures_update_after_a_change(make, client):
    deal = make.deal(stage="negotiation", value=12_000)
    before = client.get("/api/dashboard").json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    after = client.get("/api/dashboard").json()
    assert after["won_this_month"]["value"] == before["won_this_month"]["value"] + 12_000
    assert after["open"]["count"] == before["open"]["count"] - 1


# The pure functions --------------------------------------------------------


def test_month_starts_cross_the_year():
    starts = figures.month_starts(date(2027, 1, 5))
    assert starts[0] == date(2026, 2, 1)
    assert starts[-1] == date(2027, 1, 1)
    assert len(starts) == 12
    assert figures.month_end(date(2026, 2, 1)) == date(2026, 2, 28)
    assert figures.month_end(date(2026, 12, 1)) == date(2026, 12, 31)


@pytest.mark.parametrize(
    "current, history, furthest",
    [
        ("negotiation", [], 3),
        ("lost", [("new", "qualified"), ("qualified", "proposal"), ("proposal", "lost")], 2),
        ("lost", [], None),
        ("qualified", [("new", "negotiation"), ("negotiation", "qualified")], 3),
        ("won", [], 4),
    ],
)
def test_furthest_stage(current, history, furthest):
    assert figures.furthest_stage(current, history) == furthest
