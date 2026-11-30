from sqlalchemy import func, select

from accountable import db
from accountable.tables import activities, contacts, deals, organizations, stage_changes


def counts() -> dict[str, int]:
    with db.get_engine().connect() as connection:
        return {
            table.name: connection.execute(select(func.count()).select_from(table)).scalar_one()
            for table in (organizations, contacts, deals, activities, stage_changes)
        }


def build(api):
    halden = api.org("Halden Foods")
    other = api.org("Other Co")
    maya = api.contact("Maya Chen", organization_id=halden["id"])
    ben = api.contact("Ben Achterberg", organization_id=halden["id"])
    outsider = api.contact("Outsider", organization_id=other["id"])
    renewal = api.deal(halden["id"], "Renewal", contact_id=maya["id"])
    terminals = api.deal(halden["id"], "Checkout terminals", contact_id=maya["id"])
    other_deal = api.deal(other["id"], "Other deal", contact_id=outsider["id"])
    for number in range(3):
        api.activity(f"Maya {number}", contact_id=maya["id"])
    api.activity("Ben", contact_id=ben["id"])
    for number in range(4):
        api.activity(f"Renewal {number}", deal_id=renewal["id"])
    api.activity("Terminals", deal_id=terminals["id"])
    api.activity("Outsider", contact_id=outsider["id"])
    api.activity("Other deal", deal_id=other_deal["id"])
    return locals()


def test_deleting_an_organization_removes_everything_under_it(client, api):
    records = build(api)
    halden = records["halden"]
    preview = client.get(f"/api/organizations/{halden['id']}/delete-preview").json()
    assert preview == {"name": "Halden Foods", "contacts": 2, "deals": 2, "activities": 9}

    before = counts()
    assert client.delete(f"/api/organizations/{halden['id']}").status_code == 204
    after = counts()
    assert before["organizations"] - after["organizations"] == 1
    assert before["contacts"] - after["contacts"] == preview["contacts"]
    assert before["deals"] - after["deals"] == preview["deals"]
    assert before["activities"] - after["activities"] == preview["activities"]
    assert before["stage_changes"] - after["stage_changes"] == 2
    assert client.get(f"/api/deals/{records['other_deal']['id']}").status_code == 200


def test_deleting_a_contact_keeps_their_deals_with_no_main_contact(client, api):
    records = build(api)
    maya = records["maya"]
    preview = client.get(f"/api/contacts/{maya['id']}/delete-preview").json()
    assert preview == {
        "name": "Maya Chen",
        "activities": 3,
        "deals": 2,
        "organization": {"id": records["halden"]["id"], "name": "Halden Foods"},
    }

    before = counts()
    assert client.delete(f"/api/contacts/{maya['id']}").status_code == 204
    after = counts()
    assert before["contacts"] - after["contacts"] == 1
    assert before["activities"] - after["activities"] == 3
    assert after["deals"] == before["deals"]
    for name in ("renewal", "terminals"):
        deal = client.get(f"/api/deals/{records[name]['id']}").json()
        assert deal["contact"] is None
        assert deal["organization"]["name"] == "Halden Foods"
    # The deals' own activities stay.
    assert len(client.get(f"/api/deals/{records['renewal']['id']}/timeline").json()["items"]) == 5


def test_deleting_a_deal_removes_its_activities_and_stage_changes(client, api):
    records = build(api)
    renewal = records["renewal"]
    assert client.get(f"/api/deals/{renewal['id']}/delete-preview").json() == {"name": "Renewal", "activities": 4}
    before = counts()
    assert client.delete(f"/api/deals/{renewal['id']}").status_code == 204
    after = counts()
    assert before["deals"] - after["deals"] == 1
    assert before["activities"] - after["activities"] == 4
    assert before["stage_changes"] - after["stage_changes"] == 1
    assert after["contacts"] == before["contacts"]


def test_deleting_an_activity_removes_only_that_activity(client, api):
    records = build(api)
    activity = api.activity("Lonely", deal_id=records["terminals"]["id"])
    before = counts()
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    after = counts()
    assert before["activities"] - after["activities"] == 1
    assert {k: v for k, v in after.items() if k != "activities"} == {
        k: v for k, v in before.items() if k != "activities"
    }
