"""Deals API: R-DEAL-1 to R-DEAL-7, R-TAB-7, R-DEL-4, decisions 6 to 8."""

import pytest
from sqlalchemy import func, select

from backend import db


def stage_changes(deal_id: int) -> list[tuple[str, str]]:
    with db.transaction(write=False) as conn:
        rows = conn.execute(
            select(db.stage_changes.c.from_stage, db.stage_changes.c.to_stage)
            .where(db.stage_changes.c.deal_id == deal_id)
            .order_by(db.stage_changes.c.id)
        ).all()
    return [tuple(row) for row in rows]


def status_change_count() -> int:
    with db.transaction(write=False) as conn:
        return conn.execute(select(func.count()).select_from(db.status_changes)).scalar_one()


def board_order(client, stage: str) -> list[str]:
    columns = client.get("/api/pipeline").json()["columns"]
    return [c["name"] for c in next(col for col in columns if col["stage"] == stage)["cards"]]


# Adding -------------------------------------------------------------------


def test_adding_without_an_organization_gives_422(client):
    response = client.post("/api/deals", json={"name": "Lonely deal", "value": 1000})
    assert response.status_code == 422
    assert response.json()["errors"]["organization_id"] == "Choose an organization."


def test_adding_uses_the_stage_defaults(make):
    deal = make.deal(stage="proposal")
    assert deal["probability"] == 50
    assert deal["close_date"] == "2027-01-07"  # 30 days after Dec 8, 2026
    assert deal["expected"] == 5000
    plain = make.deal()
    assert plain["stage"] == "new" and plain["probability"] == 10


@pytest.mark.parametrize("stage, probability", [("won", 100), ("lost", 0)])
def test_adding_at_won_or_lost_closes_today(make, stage, probability):
    deal = make.deal(stage=stage)
    assert deal["close_date"] == "2026-12-08"
    assert deal["probability"] == probability


def test_adding_keeps_the_values_given(make):
    deal = make.deal(stage="qualified", probability=40, close_date="2027-03-01")
    assert deal["probability"] == 40
    assert deal["close_date"] == "2027-03-01"


def test_a_new_deal_goes_to_the_top_of_its_column(make, client):
    make.deal(name="First", stage="proposal")
    make.deal(name="Second", stage="proposal")
    assert board_order(client, "proposal") == ["Second", "First"]


def test_adding_at_won_converts_the_contact(make, client):
    person = make.contact(status="qualified")
    deal = make.deal(name="Big win", contact_id=person["id"], stage="won")
    assert client.get(f"/api/contacts/{person['id']}").json()["status"] == "customer"
    timeline = client.get(f"/api/contacts/{person['id']}/timeline").json()["items"]
    assert timeline[0]["kind"] == "status_change"
    assert timeline[0]["deal"] == {"id": deal["id"], "name": "Big win"}
    assert timeline[0]["from"] == "qualified"


def test_adding_is_not_a_stage_change(make):
    deal = make.deal(stage="negotiation")
    assert stage_changes(deal["id"]) == []


# Changing the stage -------------------------------------------------------


def test_changing_the_stage_records_it_and_resets_the_probability(make, client):
    deal = make.deal(stage="new", probability=33)
    edited = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert edited["probability"] == 50
    assert stage_changes(deal["id"]) == [("new", "proposal")]


def test_a_probability_sent_with_the_change_is_kept(make, client):
    deal = make.deal(stage="new")
    edited = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 60}).json()
    assert edited["probability"] == 60


def test_a_hand_set_probability_stays_while_the_stage_stays(make, client):
    deal = make.deal(stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 65})
    edited = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "stage": "proposal"}).json()
    assert edited["probability"] == 65
    assert stage_changes(deal["id"]) == []


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_set_today_unless_a_date_is_sent(make, client, stage):
    first = make.deal(close_date="2027-02-01")
    edited = client.patch(f"/api/deals/{first['id']}", json={"stage": stage}).json()
    assert edited["close_date"] == "2026-12-08"
    second = make.deal(close_date="2027-02-01")
    dated = client.patch(
        f"/api/deals/{second['id']}", json={"stage": stage, "close_date": "2026-12-01"}
    ).json()
    assert dated["close_date"] == "2026-12-01"


def test_moving_to_an_open_stage_keeps_the_close_date(make, client):
    deal = make.deal(close_date="2027-02-01")
    edited = client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}).json()
    assert edited["close_date"] == "2027-02-01"


def test_a_stage_change_from_the_form_goes_to_the_top(make, client):
    mover = make.deal(name="Mover", stage="new")
    make.deal(name="Already there", stage="proposal")
    client.patch(f"/api/deals/{mover['id']}", json={"stage": "proposal"})
    assert board_order(client, "proposal") == ["Mover", "Already there"]


# Customer conversion --------------------------------------------------------


def test_winning_converts_a_contact_who_is_not_a_customer(make, client):
    person = make.contact(status="lead")
    deal = make.deal(contact_id=person["id"], stage="negotiation")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert client.get(f"/api/contacts/{person['id']}").json()["status"] == "customer"
    assert status_change_count() == 1


def test_no_conversion_without_a_contact_or_for_a_customer(make, client):
    no_contact = make.deal(stage="proposal")
    client.patch(f"/api/deals/{no_contact['id']}", json={"stage": "won"})
    customer = make.contact(status="customer")
    deal = make.deal(contact_id=customer["id"], stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert status_change_count() == 0


def test_moving_out_of_won_keeps_the_contact_a_customer(make, client):
    person = make.contact()
    deal = make.deal(contact_id=person["id"], stage="won")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"})
    assert client.get(f"/api/contacts/{person['id']}").json()["status"] == "customer"
    assert status_change_count() == 1


def test_winning_with_a_contact_set_in_the_same_edit_converts_them(make, client):
    person = make.contact()
    deal = make.deal(stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "contact_id": person["id"]})
    assert client.get(f"/api/contacts/{person['id']}").json()["status"] == "customer"


# Organization (decision 6) -------------------------------------------------


def test_the_organization_can_not_be_cleared(make, client):
    deal = make.deal()
    response = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    assert response.status_code == 422
    assert response.json()["errors"]["organization_id"] == "Choose an organization."


def test_a_deal_that_already_has_no_organization_still_saves(make, client):
    org = make.org()
    deal = make.deal(organization_id=org["id"])
    client.delete(f"/api/organizations/{org['id']}")
    response = client.patch(
        f"/api/deals/{deal['id']}", json={"name": "Still saves", "organization_id": None}
    )
    assert response.status_code == 200
    assert response.json()["organization_id"] is None


# Late flag (R-DEAL-7) --------------------------------------------------------


@pytest.mark.parametrize(
    "stage, close_date, late",
    [
        ("proposal", "2026-12-07", True),
        ("new", "2026-11-01", True),
        ("negotiation", "2026-12-08", False),  # due today isn't late
        ("qualified", "2026-12-09", False),
        ("won", "2026-11-01", False),
        ("lost", "2026-11-01", False),
    ],
)
def test_late_only_for_open_deals_past_their_close_date(make, client, stage, close_date, late):
    deal = make.deal(stage=stage, close_date=close_date)
    assert deal["is_late"] is late
    assert client.get(f"/api/deals/{deal['id']}").json()["is_late"] is late
    cards = [c for col in client.get("/api/pipeline").json()["columns"] for c in col["cards"]]
    assert next(c for c in cards if c["id"] == deal["id"])["is_late"] is late


# List ------------------------------------------------------------------------


@pytest.fixture
def listed(make):
    acme = make.org(name="Acme")
    person = make.contact(name="Priya Shah")
    make.deal(name="Alpha", stage="won", organization_id=acme["id"], value=5000)
    make.deal(name="Bravo", stage="new", close_date="2026-12-01", contact_id=person["id"], value=7000)
    make.deal(name="Charlie", stage="proposal", close_date="2027-01-15", value=6000)
    make.deal(name="Delta", stage="proposal", close_date="2026-11-20", value=8000)
    make.deal(name="Echo", stage="lost", close_date="2026-10-01", value=1000)


def deal_names(client, **params) -> list[str]:
    return [i["name"] for i in client.get("/api/deals", params=params).json()["items"]]


def test_filter_by_stage_and_late(listed, client):
    assert deal_names(client, stage="proposal", sort="name") == ["Charlie", "Delta"]
    assert deal_names(client, late="true", sort="name") == ["Bravo", "Delta"]
    assert deal_names(client, late="true", stage="proposal") == ["Delta"]
    assert client.get("/api/deals", params={"stage": "closed"}).status_code == 422


def test_stage_sorts_in_stage_order(listed, client):
    assert deal_names(client, sort="stage") == ["Bravo", "Charlie", "Delta", "Alpha", "Echo"]
    assert deal_names(client, sort="stage", dir="desc") == ["Echo", "Alpha", "Charlie", "Delta", "Bravo"]


def test_default_sort_is_close_date_newest_first(listed, client):
    items = client.get("/api/deals").json()["items"]
    dates = [i["close_date"] for i in items]
    assert dates == sorted(dates, reverse=True)


@pytest.mark.parametrize("sort", ["name", "organization", "contact", "value", "probability", "close_date"])
def test_columns_sort_both_ways(listed, client, sort):
    for direction in ("asc", "desc"):
        items = client.get("/api/deals", params={"sort": sort, "dir": direction}).json()["items"]
        key = {"organization": "organization_name", "contact": "contact_name"}.get(sort, sort)
        values = [i[key] for i in items if i[key] is not None]
        normalize = (lambda v: v.lower()) if isinstance(values[0], str) else (lambda v: v)
        assert values == sorted(values, key=normalize, reverse=direction == "desc")
        assert all(i[key] is not None for i in items[: len(values)])


def test_search_covers_organization_and_contact_names(listed, client):
    assert deal_names(client, q="acme") == ["Alpha"]
    assert deal_names(client, q="PRIYA") == ["Bravo"]


# Limits ------------------------------------------------------------------------


@pytest.mark.parametrize(
    "field, value, message",
    [
        ("value", -1, "Enter a value from $0 to $100,000,000."),
        ("value", 100_000_001, "Enter a value from $0 to $100,000,000."),
        ("value", "lots", "Enter a whole number."),
        ("probability", 101, "Enter a probability from 0 to 100."),
        ("probability", -5, "Enter a probability from 0 to 100."),
        ("stage", "closed", "Choose a stage."),
        ("close_date", "soon", "Enter a date."),
        ("close_date", None, "Enter a close date."),
        ("name", "", "Enter a name."),
    ],
)
def test_limits(make, client, field, value, message):
    org = make.org()
    response = client.post(
        "/api/deals", json={"name": "Deal", "organization_id": org["id"], field: value}
    )
    assert response.status_code == 422
    assert response.json()["errors"][field] == message


def test_limits_allow_the_edges(make):
    assert make.deal(value=0, probability=0)["value"] == 0
    assert make.deal(value=100_000_000, probability=100)["value"] == 100_000_000


# Deleting (R-DEL-4) --------------------------------------------------------------


def test_delete_removes_activities_and_stage_changes_and_keeps_the_customer_entry(make, client):
    person = make.contact(name="Elena Ruiz")
    deal = make.deal(name="Bramble records", contact_id=person["id"], stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    for _ in range(2):
        make.activity(deal_id=deal["id"])
    impact = client.get(f"/api/deals/{deal['id']}/delete-impact").json()
    assert impact == {"name": "Bramble records", "activities": 2, "stage_changes": 1}

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert stage_changes(deal["id"]) == []
    timeline = client.get(f"/api/contacts/{person['id']}/timeline").json()["items"]
    assert len(timeline) == 1
    assert timeline[0]["kind"] == "status_change"
    assert timeline[0]["deal"] == {"id": None, "name": "Bramble records"}
