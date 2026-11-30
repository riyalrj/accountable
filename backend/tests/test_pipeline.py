from datetime import date, timedelta

import pytest

from .conftest import TODAY


@pytest.fixture
def board(client, api):
    halden = api.org("Halden Foods")
    maya = api.contact("Maya Chen", organization_id=halden["id"])
    made = {}

    def deal(name, stage, value, close, probability=None, contact=None):
        body = {"stage": stage, "close_date": str(close)}
        if probability is not None:
            body["probability"] = probability
        if contact:
            body["contact_id"] = contact["id"]
        made[name] = api.deal(halden["id"], name, value=value, **body)

    deal("New A", "new", 10000, TODAY + timedelta(days=10))
    deal("New B", "new", 3333, TODAY - timedelta(days=1), probability=15, contact=maya)  # late
    deal("Proposal A", "proposal", 1001, TODAY)  # closes today: not late
    deal("Negotiation A", "negotiation", 20000, TODAY - timedelta(days=30))  # late
    deal("Won day 90", "won", 5000, TODAY - timedelta(days=90))
    deal("Won day 91", "won", 7000, TODAY - timedelta(days=91))
    deal("Won today", "won", 2500, TODAY)
    deal("Lost day 90", "lost", 800, TODAY - timedelta(days=90))
    deal("Lost day 91", "lost", 900, TODAY - timedelta(days=91))
    return made


def columns(client):
    return {column["stage"]: column for column in client.get("/api/pipeline").json()["columns"]}


def test_six_columns_in_stage_order_with_their_totals(client, board):
    body = client.get("/api/pipeline").json()
    assert [c["stage"] for c in body["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    by_stage = {c["stage"]: c for c in body["columns"]}
    new = by_stage["new"]
    # 10000 x 10% + 3333 x 15% = 1000 + 499.95, rounded once at the end.
    assert (new["count"], new["value"], new["expected"]) == (2, 13333, 1500)
    assert (by_stage["qualified"]["count"], by_stage["qualified"]["value"], by_stage["qualified"]["deals"]) == (
        0,
        0,
        [],
    )
    assert by_stage["proposal"]["expected"] == 501  # 500.5 rounds up
    assert by_stage["negotiation"]["expected"] == 15000
    assert [c["closed_window_days"] for c in body["columns"]] == [None, None, None, None, 90, 90]


def test_the_board_totals_cover_open_deals_only(client, board):
    body = client.get("/api/pipeline").json()
    assert body["open_value"] == 10000 + 3333 + 1001 + 20000
    assert body["open_count"] == 4
    assert body["open_expected"] == round((10000 * 10 + 3333 * 15 + 1001 * 50 + 20000 * 75) / 100)
    assert body["late_count"] == 2


def test_won_and_lost_hold_only_deals_closed_in_the_last_90_days(client, board):
    by_stage = columns(client)
    assert [d["name"] for d in by_stage["won"]["deals"]] == ["Won today", "Won day 90"]
    assert [d["name"] for d in by_stage["lost"]["deals"]] == ["Lost day 90"]
    assert (by_stage["won"]["count"], by_stage["won"]["value"], by_stage["won"]["expected"]) == (2, 7500, 7500)
    assert (by_stage["lost"]["count"], by_stage["lost"]["value"], by_stage["lost"]["expected"]) == (1, 800, 0)
    # The older ones are still in the Deals table.
    names = {d["name"] for d in client.get("/api/deals", params={"page_size": 100}).json()["items"]}
    assert {"Won day 91", "Lost day 91"} <= names


def test_cards_come_in_position_order_with_every_field(client, board):
    by_stage = columns(client)
    assert [d["name"] for d in by_stage["new"]["deals"]] == ["New B", "New A"]
    client.post(f"/api/deals/{board['New B']['id']}/move", json={"stage": "new", "before_id": None})
    by_stage = columns(client)
    assert [d["name"] for d in by_stage["new"]["deals"]] == ["New A", "New B"]
    card = by_stage["new"]["deals"][1]
    assert card == {
        "id": board["New B"]["id"],
        "name": "New B",
        "organization": {"id": board["New B"]["organization"]["id"], "name": "Halden Foods"},
        "contact": {"id": board["New B"]["contact"]["id"], "name": "Maya Chen"},
        "value": 3333,
        "probability": 15,
        "close_date": str(date(2026, 11, 28)),
        "late": True,
    }
    assert by_stage["proposal"]["deals"][0]["late"] is False
    assert by_stage["new"]["deals"][0]["contact"] is None


def test_an_empty_board(client):
    body = client.get("/api/pipeline").json()
    assert (body["open_value"], body["open_expected"], body["open_count"], body["late_count"]) == (0, 0, 0, 0)
    assert all(c["deals"] == [] and c["count"] == 0 for c in body["columns"])
