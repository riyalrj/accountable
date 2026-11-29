import pytest


def test_add_with_and_without_an_organization(client, api):
    org = api.org()
    with_org = api.contact("Maya Chen", organization_id=org["id"], email="maya@example.com", job_title="Buyer")
    assert with_org["organization"] == {"id": org["id"], "name": "Halden Foods"}
    assert with_org["status"] == "lead"

    without = api.contact("Sam Lead")
    assert without["organization"] is None
    assert without["status"] == "lead"


@pytest.mark.parametrize("email", ["maya", "maya@", "@example.com", "maya@example", "maya chen@example.com"])
def test_a_bad_email_gets_a_422(client, email):
    response = client.post("/api/contacts", json={"name": "Maya Chen", "email": email})
    assert response.status_code == 422
    assert set(response.json()["errors"]) == {"email"}


def test_an_empty_email_is_fine(api):
    assert api.contact(email="")["email"] is None


def test_status_can_be_changed_by_hand_in_any_direction(client, api):
    contact = api.contact()
    for status in ("customer", "lead", "qualified", "lead"):
        assert client.patch(f"/api/contacts/{contact['id']}", json={"status": status}).json()["status"] == status
    response = client.patch(f"/api/contacts/{contact['id']}", json={"status": "vip"})
    assert response.json() == {"errors": {"status": "Choose lead, qualified or customer"}}


def test_the_status_and_organization_filters(client, api):
    org = api.org()
    api.contact("Lead One", organization_id=org["id"])
    api.contact("Customer One", status="customer", organization_id=org["id"])
    api.contact("Qualified One", status="qualified")

    def names(**params):
        return [c["name"] for c in client.get("/api/contacts", params=params).json()["items"]]

    assert names(status="lead") == ["Lead One"]
    assert names(status="customer") == ["Customer One"]
    assert names(status="qualified") == ["Qualified One"]
    assert names(organization_id=org["id"]) == ["Customer One", "Lead One"]
    assert names(organization_id=org["id"], status="customer") == ["Customer One"]
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


@pytest.fixture
def maya_on_deals(api):
    halden = api.org("Halden Foods")
    orrin = api.org("Orrin Analytics")
    maya = api.contact("Maya Chen", organization_id=halden["id"])
    first = api.deal(halden["id"], "Renewal", contact_id=maya["id"])
    second = api.deal(halden["id"], "Checkout terminals", contact_id=maya["id"])
    other_contact = api.contact("Ben Achterberg", organization_id=halden["id"])
    unrelated = api.deal(halden["id"], "Other deal", contact_id=other_contact["id"])
    return {"halden": halden, "orrin": orrin, "maya": maya, "deals": [first, second], "unrelated": unrelated}


def test_the_warning_counts_their_deals(client, maya_on_deals):
    maya = maya_on_deals["maya"]
    assert client.get("/api/deals", params={"contact_id": maya["id"]}).json()["total"] == 2


@pytest.mark.parametrize("new_org", ["orrin", None])
def test_a_changed_or_removed_organization_clears_them_from_deals_at_the_old_one(client, maya_on_deals, new_org):
    maya = maya_on_deals["maya"]
    new_id = maya_on_deals[new_org]["id"] if new_org else None
    response = client.patch(f"/api/contacts/{maya['id']}", json={"organization_id": new_id})
    assert response.status_code == 200
    assert (response.json()["organization"] or {}).get("id") == new_id
    for deal in maya_on_deals["deals"]:
        assert client.get(f"/api/deals/{deal['id']}").json()["contact"] is None
    assert client.get(f"/api/deals/{maya_on_deals['unrelated']['id']}").json()["contact"]["name"] == "Ben Achterberg"


def test_their_deals_at_a_new_organization_stay(client, maya_on_deals):
    maya = maya_on_deals["maya"]
    orrin = maya_on_deals["orrin"]
    client.patch(f"/api/contacts/{maya['id']}", json={"organization_id": orrin["id"]})
    new_deal = client.post(
        "/api/deals", json={"name": "Orrin deal", "organization_id": orrin["id"], "value": 1, "contact_id": maya["id"]}
    ).json()
    # Other edits that leave the organization alone change no deals.
    client.patch(f"/api/contacts/{maya['id']}", json={"job_title": "Director", "organization_id": orrin["id"]})
    assert client.get(f"/api/deals/{new_deal['id']}").json()["contact"]["name"] == "Maya Chen"


def test_an_unknown_organization_gets_a_422(client, api):
    contact = api.contact()
    response = client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": 999})
    assert response.json() == {"errors": {"organization_id": "Choose an organization from the list"}}
