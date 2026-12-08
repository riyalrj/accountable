"""Activities API: R-ACT-1, R-ACT-2."""

import pytest

from backend.tests.conftest import NOW


def test_an_activity_needs_exactly_one_of_contact_and_deal(make, client):
    person = make.contact()
    deal = make.deal()
    neither = client.post("/api/activities", json={"type": "note", "description": "x"})
    both = client.post(
        "/api/activities",
        json={"type": "note", "description": "x", "contact_id": person["id"], "deal_id": deal["id"]},
    )
    for response in (neither, both):
        assert response.status_code == 422
        assert response.json()["errors"]["contact_id"] == "Log the activity on a contact or a deal."


def test_description_is_required(make, client):
    person = make.contact()
    response = client.post("/api/activities", json={"type": "call", "contact_id": person["id"]})
    assert response.json()["errors"]["description"] == "Enter a description."
    blank = client.post(
        "/api/activities", json={"type": "call", "contact_id": person["id"], "description": "  "}
    )
    assert blank.json()["errors"]["description"] == "Enter a description."


@pytest.mark.parametrize("type_, ok", [("note", True), ("call", True), ("email", True), ("meeting", False)])
def test_type_is_note_call_or_email(make, client, type_, ok):
    person = make.contact()
    response = client.post(
        "/api/activities", json={"type": type_, "contact_id": person["id"], "description": "x"}
    )
    assert (response.status_code == 201) is ok
    if not ok:
        assert response.json()["errors"]["type"] == "Choose Note, Call or Email."


def test_occurred_at_defaults_to_now_and_is_sent_as_utc(make):
    activity = make.activity(contact_id=make.contact()["id"])
    assert activity["occurred_at"] == NOW.isoformat() + "Z"


def test_a_time_with_an_offset_is_stored_as_utc(make):
    activity = make.activity(
        contact_id=make.contact()["id"], occurred_at="2026-12-08T09:30:00-05:00"
    )
    assert activity["occurred_at"] == "2026-12-08T14:30:00Z"


def test_done_without_a_follow_up_date_gives_422(make, client):
    person = make.contact()
    response = client.post(
        "/api/activities",
        json={"type": "call", "contact_id": person["id"], "description": "x", "done": True},
    )
    assert response.status_code == 422
    assert response.json()["errors"]["done"] == "Add a follow-up date first."
    activity = make.activity(contact_id=person["id"])
    edit = client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    assert edit.status_code == 422


def test_marking_done_and_removing_the_follow_up_date(make, client):
    activity = make.activity(contact_id=make.contact()["id"], follow_up_date="2026-12-10")
    assert activity["done"] is False
    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True
    cleared = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None
    assert cleared["done"] is False


def test_edit_and_delete(make, client):
    deal = make.deal(name="Northwind renewal")
    activity = make.activity(deal_id=deal["id"], type="email", description="Sent the quote")
    assert activity["deal_name"] == "Northwind renewal"
    edited = client.patch(
        f"/api/activities/{activity['id']}", json={"description": "Sent the revised quote", "type": "call"}
    ).json()
    assert edited["description"] == "Sent the revised quote"
    assert edited["type"] == "call"
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": False}).status_code == 404
