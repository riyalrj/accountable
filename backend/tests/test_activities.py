from datetime import datetime

import pytest


@pytest.fixture
def records(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"])
    return {"contact": contact, "deal": deal}


def test_an_activity_on_both_or_neither_gets_a_422(client, records):
    both = client.post(
        "/api/activities",
        json={"description": "Hi", "contact_id": records["contact"]["id"], "deal_id": records["deal"]["id"]},
    )
    assert both.status_code == 422
    assert both.json() == {"errors": {"contact_id": "Log the activity on one contact or one deal"}}
    neither = client.post("/api/activities", json={"description": "Hi"})
    assert neither.status_code == 422


def test_a_missing_record_gets_a_422(client, records):
    assert client.post("/api/activities", json={"description": "Hi", "deal_id": 999}).json() == {
        "errors": {"deal_id": "Choose a deal from the list"}
    }
    assert client.post("/api/activities", json={"description": "Hi", "contact_id": 999}).status_code == 422


def test_type_and_description(client, api, records):
    deal_id = records["deal"]["id"]
    note = api.activity("A note", deal_id=deal_id)
    assert note["type"] == "note"
    for kind in ("call", "email"):
        assert api.activity("X", deal_id=deal_id, type=kind)["type"] == kind
    bad_type = client.post("/api/activities", json={"description": "X", "deal_id": deal_id, "type": "fax"})
    assert bad_type.json() == {"errors": {"type": "Choose note, call or email"}}
    no_text = client.post("/api/activities", json={"description": "  ", "deal_id": deal_id})
    assert no_text.json() == {"errors": {"description": "Enter a description"}}


def test_when_it_happened_defaults_to_now(api, records):
    activity = api.activity(contact_id=records["contact"]["id"])
    when = datetime.fromisoformat(activity["occurred_at"])
    assert when.date().isoformat() == "2026-11-29"
    assert when.tzinfo is None


def test_when_it_happened_can_be_given(api, records):
    activity = api.activity(contact_id=records["contact"]["id"], occurred_at="2026-11-12T14:30")
    assert activity["occurred_at"] == "2026-11-12T14:30:00"


def test_the_follow_up_date_and_done_can_be_changed(client, api, records):
    activity = api.activity(deal_id=records["deal"]["id"], follow_up_date="2026-11-27")
    assert activity["follow_up_date"] == "2026-11-27"
    assert activity["overdue"] is True and activity["due_in_days"] == -2

    later = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_date": "2026-12-02"}).json()
    assert later["follow_up_date"] == "2026-12-02"
    assert later["overdue"] is False and later["due_in_days"] == 3

    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True

    edited = client.patch(
        f"/api/activities/{activity['id']}", json={"description": "Edited", "type": "email", "follow_up_date": None}
    ).json()
    assert (edited["description"], edited["type"], edited["follow_up_date"]) == ("Edited", "email", None)
    assert edited["done"] is True


def test_an_activity_cant_be_moved_to_another_record(client, api, records):
    activity = api.activity(deal_id=records["deal"]["id"])
    for body in ({"deal_id": None}, {"contact_id": records["contact"]["id"]}):
        response = client.patch(f"/api/activities/{activity['id']}", json=body)
        assert response.status_code == 422
    unchanged = client.get(f"/api/deals/{records['deal']['id']}/timeline").json()["items"]
    assert any(item["kind"] == "activity" and item["id"] == activity["id"] for item in unchanged)


def test_delete_an_activity(client, api, records):
    activity = api.activity(deal_id=records["deal"]["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": True}).status_code == 404
