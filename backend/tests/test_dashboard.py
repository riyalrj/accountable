"""The dashboard against a small hand-built data set with known answers. Today is Nov 29, 2026."""

from datetime import datetime

import pytest
from sqlalchemy import update

from accountable import db
from accountable.tables import deals, stage_changes


def set_created(deal_id: int, when: datetime) -> None:
    with db.get_engine().begin() as connection:
        connection.execute(update(deals).where(deals.c.id == deal_id).values(created_at=when))


def set_changes_at(deal_id: int, when: datetime) -> None:
    with db.get_engine().begin() as connection:
        connection.execute(update(stage_changes).where(stage_changes.c.deal_id == deal_id).values(changed_at=when))


@pytest.fixture
def closed(api):
    org = api.org()
    for name, stage, value, close in [
        ("W1", "won", 30000, "2026-11-05"),
        ("W2", "won", 20000, "2026-11-28"),
        ("W3", "won", 40000, "2026-10-15"),
        ("W4", "won", 10000, "2026-01-10"),
        ("W5 too old", "won", 99000, "2025-11-30"),
        ("L1", "lost", 5000, "2026-11-02"),
        ("L2", "lost", 7000, "2025-12-01"),
        ("L3 too old", "lost", 3000, "2025-11-15"),
    ]:
        api.deal(org["id"], name, value=value, stage=stage, close_date=close)
    api.deal(org["id"], "O1", value=10000, stage="new")
    api.deal(org["id"], "O2", value=3333, stage="proposal")
    api.deal(org["id"], "O3", value=1001, stage="negotiation")
    return org


def test_revenue_this_month_last_month_and_the_change(client, closed):
    body = client.get("/api/dashboard").json()
    assert body["today"] == "2026-11-29"
    assert body["revenue_this_month"] == 50000
    assert body["won_this_month"] == 2
    assert body["revenue_last_month"] == 40000
    assert body["change_pct"] == 25


def test_change_is_null_when_last_month_had_no_revenue(client, api):
    org = api.org()
    api.deal(org["id"], value=1000, stage="won", close_date="2026-11-10")
    body = client.get("/api/dashboard").json()
    assert (body["revenue_this_month"], body["revenue_last_month"], body["change_pct"]) == (1000, 0, None)


def test_a_drop_from_last_month_is_negative(client, api):
    org = api.org()
    api.deal(org["id"], value=1000, stage="won", close_date="2026-11-10")
    api.deal(org["id"], value=3000, stage="won", close_date="2026-10-10")
    assert client.get("/api/dashboard").json()["change_pct"] == -67


def test_open_value_count_and_expected_rounded_once(client, closed):
    body = client.get("/api/dashboard").json()
    assert body["open_value"] == 14334
    assert body["open_count"] == 3
    # 1000 + 1666.5 + 750.75 = 3417.25. Rounding each deal first would give 3418.
    assert body["expected"] == 3417
    assert body["pipeline"] == [
        {"stage": "new", "count": 1, "value": 10000, "expected": 1000},
        {"stage": "qualified", "count": 0, "value": 0, "expected": 0},
        {"stage": "proposal", "count": 1, "value": 3333, "expected": 1667},
        {"stage": "negotiation", "count": 1, "value": 1001, "expected": 751},
    ]


def test_the_win_rate_over_12_months(client, closed):
    body = client.get("/api/dashboard").json()
    assert (body["won_12m"], body["lost_12m"]) == (4, 2)
    assert body["win_rate"] == 67


def test_with_nothing_closed(client):
    body = client.get("/api/dashboard").json()
    assert body["win_rate"] is None
    assert body["change_pct"] is None
    assert (body["revenue_this_month"], body["open_value"], body["expected"]) == (0, 0, 0)
    assert all(step["value"] == 0 for step in body["funnel"])
    assert body["follow_ups"] == {"overdue": [], "coming_up": []}
    assert body["recent"] == []


def test_twelve_months_oldest_first_across_the_new_year(client, closed):
    months = client.get("/api/dashboard").json()["months"]
    assert [m["month"] for m in months] == [
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
        "2026-04",
        "2026-05",
        "2026-06",
        "2026-07",
        "2026-08",
        "2026-09",
        "2026-10",
        "2026-11",
    ]
    assert months[0] == {"month": "2025-12", "revenue": 0, "won": 0, "lost": 1}
    assert months[1] == {"month": "2026-01", "revenue": 10000, "won": 1, "lost": 0}
    assert months[5] == {"month": "2026-05", "revenue": 0, "won": 0, "lost": 0}
    assert months[10] == {"month": "2026-10", "revenue": 40000, "won": 1, "lost": 0}
    assert months[11] == {"month": "2026-11", "revenue": 50000, "won": 2, "lost": 1}


@pytest.fixture
def funnel_deals(client, api):
    org = api.org()
    created_at_qualified = api.deal(org["id"], "Created at Qualified", value=50000, stage="qualified")

    lost = api.deal(org["id"], "Lost at Proposal", value=1000)
    for stage in ("qualified", "proposal", "lost"):
        client.patch(f"/api/deals/{lost['id']}", json={"stage": stage})

    out_of_won = api.deal(org["id"], "Moved out of Won", value=10000, stage="negotiation")
    client.post(f"/api/deals/{out_of_won['id']}/move", json={"stage": "won", "before_id": None})
    client.patch(f"/api/deals/{out_of_won['id']}", json={"stage": "proposal"})

    won = api.deal(org["id"], "Won straight from New", value=100000)
    client.patch(f"/api/deals/{won['id']}", json={"stage": "won"})

    too_old = api.deal(org["id"], "Created 13 months ago", value=1000000, stage="won")
    set_created(too_old["id"], datetime(2025, 11, 30, 12, 0))
    return created_at_qualified


def test_the_funnel(client, funnel_deals):
    funnel = client.get("/api/dashboard").json()["funnel"]
    assert funnel == [
        # A deal created at Qualified counts at New. Values are each deal's current value.
        {"stage": "new", "value": 161000, "share_of_previous": None},
        {"stage": "qualified", "value": 161000, "share_of_previous": 100},
        # The lost deal counts up to Proposal, the stage it reached before it was lost.
        {"stage": "proposal", "value": 111000, "share_of_previous": 69},
        # The deal moved out of Won counts up to Negotiation, its furthest open stage...
        {"stage": "negotiation", "value": 110000, "share_of_previous": 99},
        # ...but not at Won. The deal created 13 months ago is left out everywhere.
        {"stage": "won", "value": 100000, "share_of_previous": 91},
    ]


@pytest.fixture
def follow_ups(api):
    org = api.org()
    maya = api.contact("Maya Chen", organization_id=org["id"])
    deal = api.deal(org["id"], "Renewal")
    for description, date, done, record in [
        ("Yesterday", "2026-11-28", False, {"deal_id": deal["id"]}),
        ("Last week", "2026-11-20", False, {"contact_id": maya["id"]}),
        ("Today", "2026-11-29", False, {"contact_id": maya["id"]}),
        ("In 7 days", "2026-12-06", False, {"deal_id": deal["id"]}),
        ("In 8 days", "2026-12-07", False, {"deal_id": deal["id"]}),
        ("Done yesterday", "2026-11-28", True, {"deal_id": deal["id"]}),
        ("Done today", "2026-11-29", True, {"deal_id": deal["id"]}),
    ]:
        api.activity(description, follow_up_date=date, done=done, type="call", occurred_at="2026-11-10T10:00", **record)
    api.activity("No follow-up", deal_id=deal["id"], occurred_at="2026-11-10T10:00")
    return {"maya": maya, "deal": deal}


def test_the_follow_up_boundaries(client, follow_ups):
    lists = client.get("/api/dashboard").json()["follow_ups"]
    assert [(f["description"], f["due_in_days"]) for f in lists["overdue"]] == [("Last week", -9), ("Yesterday", -1)]
    assert [(f["description"], f["due_in_days"]) for f in lists["coming_up"]] == [("Today", 0), ("In 7 days", 7)]
    yesterday = lists["overdue"][1]
    assert yesterday["type"] == "call"
    assert yesterday["follow_up_date"] == "2026-11-28"
    assert yesterday["record"] == {"kind": "deal", "id": follow_ups["deal"]["id"], "name": "Renewal"}
    assert lists["overdue"][0]["record"] == {"kind": "contact", "id": follow_ups["maya"]["id"], "name": "Maya Chen"}
    assert isinstance(yesterday["activity_id"], int)


def test_marking_a_follow_up_done_takes_it_off(client, follow_ups):
    item = client.get("/api/dashboard").json()["follow_ups"]["coming_up"][0]
    client.patch(f"/api/activities/{item['activity_id']}", json={"done": True})
    lists = client.get("/api/dashboard").json()["follow_ups"]
    assert item["activity_id"] not in [f["activity_id"] for f in lists["coming_up"]]


def test_recent_activity_mixes_the_10_newest_and_leaves_out_the_future(client, api):
    org = api.org()
    maya = api.contact("Maya Chen", organization_id=org["id"])
    deal = api.deal(org["id"], "Renewal")
    set_changes_at(deal["id"], datetime(2026, 11, 20, 9, 0))
    for day in range(10, 22):
        api.activity(f"Day {day}", contact_id=maya["id"], occurred_at=f"2026-11-{day}T10:00")
    api.activity("In the future", deal_id=deal["id"], occurred_at="2026-12-05T10:00")
    moved = api.deal(org["id"], "Moved deal")
    client.patch(f"/api/deals/{moved['id']}", json={"stage": "proposal"})
    set_changes_at(moved["id"], datetime(2026, 11, 25, 9, 0))

    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    summary = [r.get("description") or f"{r['from_stage']}->{r['to_stage']}" for r in recent]
    assert summary == [
        "new->proposal",
        "None->new",
        "Day 21",
        "Day 20",
        "None->new",
        "Day 19",
        "Day 18",
        "Day 17",
        "Day 16",
        "Day 15",
    ]
    assert recent[0]["record"] == {"kind": "deal", "id": moved["id"], "name": "Moved deal"}
    assert recent[2]["record"] == {"kind": "contact", "id": maya["id"], "name": "Maya Chen"}
    assert recent[4]["record"]["name"] == "Renewal"


def test_the_dashboard_reflects_a_deal_marked_won(client, api):
    org = api.org()
    lead = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], value=12000, stage="negotiation", contact_id=lead["id"])
    before = client.get("/api/dashboard").json()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "before_id": None})
    after = client.get("/api/dashboard").json()
    assert after["revenue_this_month"] - before["revenue_this_month"] == 12000
    assert after["months"][-1]["won"] - before["months"][-1]["won"] == 1
    assert after["open_value"] == before["open_value"] - 12000
    assert client.get(f"/api/contacts/{lead['id']}").json()["status"] == "customer"


def test_follow_ups_on_deleted_records_go(client, follow_ups):
    client.delete(f"/api/deals/{follow_ups['deal']['id']}")
    lists = client.get("/api/dashboard").json()["follow_ups"]
    assert [f["description"] for f in lists["overdue"] + lists["coming_up"]] == ["Last week", "Today"]
