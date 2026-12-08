"""Timelines: R-PAGE-2 to R-PAGE-4, decision 10."""

from datetime import datetime, timedelta

from sqlalchemy import select

from backend import db
from backend.tests.conftest import set_row


def kinds(items) -> list[str]:
    return [item["kind"] for item in items]


def test_deal_timeline_has_activities_and_stage_changes_newest_first(make, client):
    deal = make.deal(stage="new")
    make.activity(deal_id=deal["id"], description="Older", occurred_at="2026-12-01T10:00:00Z")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    make.activity(deal_id=deal["id"], description="Future", occurred_at="2026-12-20T10:00:00Z")
    items = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert kinds(items) == ["activity", "stage_change", "activity"]
    assert items[1]["from"] == "new" and items[1]["to"] == "proposal"
    assert items[2]["description"] == "Older"


def test_contact_timeline(make, client):
    person = make.contact(name="Priya Shah")
    other = make.contact(name="Someone Else")
    deal = make.deal(name="Northwind renewal", contact_id=person["id"], stage="proposal")
    make.activity(contact_id=person["id"], description="Own note", occurred_at="2026-12-01T09:00:00Z")
    make.activity(deal_id=deal["id"], description="On the deal", occurred_at="2026-12-02T09:00:00Z")
    make.activity(contact_id=other["id"], description="Not theirs")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})

    items = client.get(f"/api/contacts/{person['id']}/timeline").json()["items"]
    # The customer entry, the deal's activity with its name, their own note.
    # No stage changes.
    assert kinds(items) == ["status_change", "activity", "activity"]
    assert items[0]["deal"]["name"] == "Northwind renewal"
    assert items[1]["description"] == "On the deal"
    assert items[1]["deal"] == {"id": deal["id"], "name": "Northwind renewal"}
    assert items[2]["description"] == "Own note"
    assert items[2]["deal"] is None


def test_a_new_main_contact_takes_over_the_deals_activities(make, client):
    first = make.contact()
    second = make.contact()
    deal = make.deal(contact_id=first["id"])
    make.activity(deal_id=deal["id"], description="Call on the deal")
    assert client.get(f"/api/contacts/{first['id']}/timeline").json()["total"] == 1
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": second["id"]})
    assert client.get(f"/api/contacts/{first['id']}/timeline").json()["total"] == 0
    moved = client.get(f"/api/contacts/{second['id']}/timeline").json()["items"]
    assert [i["description"] for i in moved] == ["Call on the deal"]


def test_pages_of_50_with_a_stable_order(make, client):
    person = make.contact()
    same_time = "2026-12-05T12:00:00Z"
    made = [make.activity(contact_id=person["id"], occurred_at=same_time)["id"] for _ in range(70)]
    first = client.get(f"/api/contacts/{person['id']}/timeline").json()
    assert first["total"] == 70
    assert len(first["items"]) == 50
    second = client.get(f"/api/contacts/{person['id']}/timeline", params={"offset": 50}).json()
    assert len(second["items"]) == 20
    ids = [i["id"] for i in first["items"] + second["items"]]
    assert ids == sorted(made, reverse=True)
    again = client.get(f"/api/contacts/{person['id']}/timeline").json()
    assert [i["id"] for i in again["items"]] == ids[:50]


def test_entries_at_the_same_time_keep_a_stable_order(make, client):
    person = make.contact()
    deal = make.deal(contact_id=person["id"], stage="negotiation")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    activity = make.activity(deal_id=deal["id"])
    with db.transaction(write=False) as conn:
        changed_at = conn.execute(select(db.stage_changes.c.changed_at)).scalar_one()
    set_row(db.activities, activity["id"], occurred_at=changed_at)
    items = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert kinds(items) == ["stage_change", "activity"]


def test_unknown_records_give_404(client):
    assert client.get("/api/deals/999/timeline").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404


def test_entry_times_are_utc_with_z(make, client):
    deal = make.deal()
    make.activity(deal_id=deal["id"], occurred_at="2026-12-08T09:15:00")
    item = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"][0]
    assert item["at"] == "2026-12-08T09:15:00Z"
    assert datetime.fromisoformat(item["at"]).utcoffset() == timedelta(0)
