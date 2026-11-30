from datetime import date

import pytest


def board_order(client, stage: str) -> list[str]:
    """Deal names in a column, top first, read through the move endpoint's order (position)."""
    deals = client.get("/api/deals", params={"stage": stage, "page_size": 100}).json()["items"]
    full = [client.get(f"/api/deals/{d['id']}").json() for d in deals]
    return [d["name"] for d in sorted(full, key=lambda d: (d["position"], d["id"]))]


def timeline_texts(client, deal_id: int) -> list[tuple]:
    items = client.get(f"/api/deals/{deal_id}/timeline").json()["items"]
    return [(i["from_stage"], i["to_stage"]) for i in items if i["kind"] == "stage_change"]


def test_a_new_deal_defaults(client, api):
    org = api.org()
    api.deal(org["id"], "Older")
    deal = api.deal(org["id"], "Renewal")
    assert deal["stage"] == "new"
    assert deal["probability"] == 10
    assert deal["close_date"] == "2026-12-29"
    assert deal["expected"] == 1000
    assert timeline_texts(client, deal["id"]) == [(None, "new")]
    assert board_order(client, "new") == ["Renewal", "Older"]


@pytest.mark.parametrize(
    ("body", "field", "message"),
    [
        ({"organization_id": 1, "value": 1}, "name", "Enter a name"),
        ({"name": "X", "value": 1}, "organization_id", "Choose an organization"),
        ({"name": "X", "organization_id": 1}, "value", "Enter a value"),
        ({"name": "X", "organization_id": 1, "value": 1, "stage": None}, "stage", "Choose a stage"),
        ({"name": "X", "organization_id": 1, "value": 1, "stage": "maybe"}, "stage", "Choose a stage"),
        ({"name": "X", "organization_id": 1, "value": 1, "close_date": None}, "close_date", "Enter a close date"),
        ({"name": "X", "organization_id": 1, "value": 1.5}, "value", "Enter a whole number of dollars, 0 or more"),
        ({"name": "X", "organization_id": 1, "value": -1}, "value", "Enter a whole number of dollars, 0 or more"),
        ({"name": "X", "organization_id": 1, "value": "lots"}, "value", "Enter a whole number of dollars, 0 or more"),
        (
            {"name": "X", "organization_id": 1, "value": 1, "probability": 101},
            "probability",
            "Enter a probability from 0 to 100",
        ),
        (
            {"name": "X", "organization_id": 1, "value": 1, "probability": -1},
            "probability",
            "Enter a probability from 0 to 100",
        ),
        ({"name": "X", "organization_id": 999, "value": 1}, "organization_id", "Choose an organization from the list"),
    ],
)
def test_required_fields_and_checks(client, api, body, field, message):
    api.org()
    response = client.post("/api/deals", json=body)
    assert response.status_code == 422
    assert response.json()["errors"][field] == message


def test_a_value_of_zero_and_probabilities_at_the_ends_are_fine(api):
    org = api.org()
    assert api.deal(org["id"], value=0, probability=0)["value"] == 0
    assert api.deal(org["id"], value=5, probability=100)["probability"] == 100


def test_required_fields_cant_be_cleared(client, api):
    deal = api.deal(api.org()["id"])
    for field in ("name", "organization_id", "stage", "value", "probability", "close_date"):
        response = client.patch(f"/api/deals/{deal['id']}", json={field: None})
        assert response.status_code == 422, field
        assert field in response.json()["errors"]


def test_a_probability_cleared_with_a_stage_change_gets_a_422_not_a_server_error(client, api):
    deal = api.deal(api.org()["id"])
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": None})
    assert response.status_code == 422
    assert response.json() == {"errors": {"probability": "Enter a probability from 0 to 100"}}
    assert client.get(f"/api/deals/{deal['id']}").json()["stage"] == "new"


def test_a_main_contact_from_another_organization_gets_a_422(client, api):
    halden = api.org("Halden Foods")
    orrin = api.org("Orrin Analytics")
    ben = api.contact("Ben Achterberg", organization_id=orrin["id"])
    response = client.post(
        "/api/deals", json={"name": "X", "organization_id": halden["id"], "value": 1, "contact_id": ben["id"]}
    )
    assert response.json() == {"errors": {"contact_id": "Choose a contact at this deal's organization"}}

    deal = api.deal(halden["id"])
    response = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": ben["id"]})
    assert response.json() == {"errors": {"contact_id": "Choose a contact at this deal's organization"}}

    lead = api.contact("No Org Lead")
    response = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": lead["id"]})
    assert response.status_code == 422


def test_a_changed_organization_clears_a_main_contact_who_doesnt_work_there(client, api):
    halden = api.org("Halden Foods")
    orrin = api.org("Orrin Analytics")
    maya = api.contact("Maya Chen", organization_id=halden["id"])
    ben = api.contact("Ben Achterberg", organization_id=orrin["id"])
    deal = api.deal(halden["id"], contact_id=maya["id"])

    moved = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": orrin["id"]}).json()
    assert moved["organization"]["id"] == orrin["id"]
    assert moved["contact"] is None

    # Changing both at once keeps the new contact.
    both = client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": halden["id"], "contact_id": maya["id"]}
    ).json()
    assert both["contact"]["name"] == "Maya Chen"
    assert client.patch(f"/api/deals/{deal['id']}", json={"contact_id": None}).json()["contact"] is None
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"organization_id": orrin["id"], "contact_id": ben["id"]}).json()[
            "contact"
        ]["name"]
        == "Ben Achterberg"
    )


def test_a_patch_stage_change_follows_the_rules_end_to_end(client, api):
    org = api.org()
    maya = api.contact(organization_id=org["id"], status="qualified")
    api.deal(org["id"], "Already won", stage="won")
    deal = api.deal(org["id"], "Renewal", contact_id=maya["id"], stage="negotiation", close_date="2027-01-15")

    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["probability"] == 100
    assert won["close_date"] == "2026-11-29"
    assert client.get(f"/api/contacts/{maya['id']}").json()["status"] == "customer"
    assert timeline_texts(client, deal["id"]) == [("negotiation", "won"), (None, "negotiation")]
    assert board_order(client, "won") == ["Renewal", "Already won"]

    # Back to an open stage: the stage's probability, the close date and the status stay.
    back = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert back["probability"] == 50
    assert back["close_date"] == "2026-11-29"
    assert client.get(f"/api/contacts/{maya['id']}").json()["status"] == "customer"
    assert timeline_texts(client, deal["id"])[0] == ("won", "proposal")


def test_values_set_in_the_same_edit_are_kept(client, api):
    deal = api.deal(api.org()["id"], stage="proposal")
    edited = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "lost", "probability": 5, "close_date": "2026-11-20"}
    ).json()
    assert (edited["probability"], edited["close_date"]) == (5, "2026-11-20")
    hand_set = client.patch(f"/api/deals/{deal['id']}", json={"probability": 40}).json()
    assert hand_set["probability"] == 40
    assert timeline_texts(client, deal["id"]) == [("proposal", "lost"), (None, "proposal")]


def test_an_edit_without_a_stage_change_adds_no_entry_and_keeps_the_place(client, api):
    org = api.org()
    deal = api.deal(org["id"], "First")
    api.deal(org["id"], "Second")
    client.patch(f"/api/deals/{deal['id']}", json={"value": 99, "stage": "new"})
    assert timeline_texts(client, deal["id"]) == [(None, "new")]
    assert board_order(client, "new") == ["Second", "First"]


def test_a_new_deal_at_won_makes_its_contact_a_customer(client, api):
    org = api.org()
    lead = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], stage="won", contact_id=lead["id"])
    assert deal["close_date"] == "2026-11-29" and deal["probability"] == 100
    assert client.get(f"/api/contacts/{lead['id']}").json()["status"] == "customer"


def test_the_filters(client, api):
    halden = api.org("Halden Foods")
    orrin = api.org("Orrin Analytics")
    maya = api.contact(organization_id=halden["id"])
    api.deal(halden["id"], "Late one", stage="proposal", close_date="2026-11-20", contact_id=maya["id"])
    api.deal(halden["id"], "Due today", stage="proposal", close_date="2026-11-29")
    api.deal(orrin["id"], "Old win", stage="won", close_date="2026-01-10")
    api.deal(orrin["id"], "Future", stage="new")

    def names(**params):
        return sorted(d["name"] for d in client.get("/api/deals", params=params).json()["items"])

    assert names(stage="proposal") == ["Due today", "Late one"]
    assert names(organization_id=orrin["id"]) == ["Future", "Old win"]
    assert names(contact_id=maya["id"]) == ["Late one"]
    assert names(late="true") == ["Late one"]
    assert names(late="true", stage="new") == []
    late_row = client.get("/api/deals", params={"late": "true"}).json()["items"][0]
    assert late_row["late"] is True
    assert {d["name"]: d["late"] for d in client.get("/api/deals").json()["items"]} == {
        "Late one": True,
        "Due today": False,
        "Old win": False,
        "Future": False,
    }


def test_the_close_date_is_a_plain_date(api):
    deal = api.deal(api.org()["id"], close_date=str(date(2027, 2, 28)))
    assert deal["close_date"] == "2027-02-28"
