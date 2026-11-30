from datetime import datetime, timedelta

from sqlalchemy import update

from accountable import db
from accountable.tables import stage_changes


def items(client, path: str, offset: int = 0) -> dict:
    response = client.get(path, params={"offset": offset})
    assert response.status_code == 200, response.text
    return response.json()


def set_changed_at(deal_id: int, when: datetime) -> None:
    with db.get_engine().begin() as connection:
        connection.execute(update(stage_changes).where(stage_changes.c.deal_id == deal_id).values(changed_at=when))


def test_a_deal_timeline_merges_activities_and_stage_changes_newest_first(client, api):
    org = api.org()
    deal = api.deal(org["id"], stage="qualified")
    set_changed_at(deal["id"], datetime(2026, 11, 20, 9, 0))
    api.activity("Before", deal_id=deal["id"], occurred_at="2026-11-18T10:00", type="call")
    api.activity("After", deal_id=deal["id"], occurred_at="2026-11-25T10:00", type="email", follow_up_date="2026-12-02")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})

    timeline = items(client, f"/api/deals/{deal['id']}/timeline")
    assert timeline["has_more"] is False
    summary = [(i["kind"], i.get("description") or f"{i['from_stage']}->{i['to_stage']}") for i in timeline["items"]]
    assert summary == [
        ("stage_change", "qualified->proposal"),
        ("activity", "After"),
        ("stage_change", "None->qualified"),
        ("activity", "Before"),
    ]
    after = timeline["items"][1]
    assert after["type"] == "email" and after["follow_up_date"] == "2026-12-02" and after["due_in_days"] == 3
    assert after["at"] == "2026-11-25T10:00:00"


def test_a_contact_timeline_adds_their_deals_with_the_deal_name(client, api):
    org = api.org()
    maya = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], "Renewal 2027", contact_id=maya["id"])
    set_changed_at(deal["id"], datetime(2026, 11, 10, 9, 0))
    other = api.deal(org["id"], "Someone else's")
    api.activity("Own note", contact_id=maya["id"], occurred_at="2026-11-12T09:00")
    api.activity("On the deal", deal_id=deal["id"], occurred_at="2026-11-14T09:00")
    api.activity("Not hers", deal_id=other["id"], occurred_at="2026-11-15T09:00")

    timeline = items(client, f"/api/contacts/{maya['id']}/timeline")["items"]
    assert [(i["kind"], i.get("description"), i.get("deal")) for i in timeline] == [
        ("activity", "On the deal", {"id": deal["id"], "name": "Renewal 2027"}),
        ("activity", "Own note", None),
        ("stage_change", None, {"id": deal["id"], "name": "Renewal 2027"}),
    ]


def test_when_the_main_contact_changes_the_history_moves(client, api):
    org = api.org()
    maya = api.contact("Maya Chen", organization_id=org["id"])
    ben = api.contact("Ben Achterberg", organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=maya["id"])
    api.activity("On the deal", deal_id=deal["id"])
    api.activity("Maya's own", contact_id=maya["id"])

    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": ben["id"]})

    maya_items = items(client, f"/api/contacts/{maya['id']}/timeline")["items"]
    ben_items = items(client, f"/api/contacts/{ben['id']}/timeline")["items"]
    assert [i.get("description") for i in maya_items] == ["Maya's own"]
    assert sorted((i["kind"], i.get("description")) for i in ben_items) == [
        ("activity", "On the deal"),
        ("stage_change", None),
    ]


def test_fifty_at_a_time_with_nothing_missed_or_repeated(client, api):
    org = api.org()
    deal = api.deal(org["id"])
    start = datetime(2026, 6, 1, 9, 0)
    for number in range(120):
        # Pairs share a time, so the tie-breaker matters.
        api.activity(
            f"Entry {number}", deal_id=deal["id"], occurred_at=(start + timedelta(hours=number // 2)).isoformat()
        )

    first = items(client, f"/api/deals/{deal['id']}/timeline")
    assert len(first["items"]) == 50 and first["has_more"] is True
    second = items(client, f"/api/deals/{deal['id']}/timeline", offset=50)
    assert len(second["items"]) == 50 and second["has_more"] is True
    third = items(client, f"/api/deals/{deal['id']}/timeline", offset=100)
    assert len(third["items"]) == 21 and third["has_more"] is False

    seen = [(i["kind"], i["id"]) for page in (first, second, third) for i in page["items"]]
    assert len(seen) == len(set(seen)) == 121
    times = [i["at"] for page in (first, second, third) for i in page["items"]]
    assert times == sorted(times, reverse=True)
    # Ties go to the newest id.
    assert first["items"][1]["id"] < first["items"][0]["id"] or first["items"][0]["kind"] == "stage_change"
