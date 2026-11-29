def test_add_read_change_and_delete(client, api):
    created = api.org("Halden Foods", website="haldenfoods.example.com", industry="Retail", notes="Renews in January")
    assert created["name"] == "Halden Foods"
    assert created["website"] == "haldenfoods.example.com"
    assert created["notes"] == "Renews in January"

    read = client.get(f"/api/organizations/{created['id']}").json()
    assert read == created

    changed = client.patch(f"/api/organizations/{created['id']}", json={"industry": "Food and drink"}).json()
    assert changed["industry"] == "Food and drink"
    assert changed["name"] == "Halden Foods"
    assert changed["notes"] == "Renews in January"

    cleared = client.patch(f"/api/organizations/{created['id']}", json={"website": ""}).json()
    assert cleared["website"] is None

    assert client.delete(f"/api/organizations/{created['id']}").status_code == 204
    assert client.get(f"/api/organizations/{created['id']}").status_code == 404


def test_the_name_is_required(client, api):
    assert client.post("/api/organizations", json={}).json() == {"errors": {"name": "Enter a name"}}
    assert client.post("/api/organizations", json={"name": "   "}).json() == {"errors": {"name": "Enter a name"}}
    org = api.org()
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert response.status_code == 422
    assert response.json() == {"errors": {"name": "Enter a name"}}


def test_names_are_trimmed(api):
    assert api.org("  Halden Foods  ")["name"] == "Halden Foods"


def test_the_list_counts_open_deals_only(client, api):
    org = api.org()
    other = api.org("Other Co")
    api.contact(organization_id=org["id"])
    api.contact("Ben Achterberg", organization_id=org["id"])
    api.contact("Elsewhere", organization_id=other["id"])
    api.deal(org["id"], "Open one", value=10000, stage="new")
    api.deal(org["id"], "Open two", value=5000, stage="negotiation")
    api.deal(org["id"], "Won", value=40000, stage="won")
    api.deal(org["id"], "Lost", value=7000, stage="lost")

    row = next(item for item in client.get("/api/organizations").json()["items"] if item["id"] == org["id"])
    assert row["contact_count"] == 2
    assert row["open_deal_count"] == 2
    assert row["open_value"] == 15000

    page = client.get(f"/api/organizations/{org['id']}").json()
    assert page["won_value"] == 40000
    assert page["open_value"] == 15000
    assert page["deal_count"] == 4


def test_an_organization_with_nothing_shows_zeros(client, api):
    org = api.org()
    page = client.get(f"/api/organizations/{org['id']}").json()
    assert (page["contact_count"], page["open_deal_count"], page["open_value"], page["won_value"]) == (0, 0, 0, 0)


def test_industry_suggestions_list_each_industry_in_use_once(client, api):
    api.org("A", industry="Retail")
    api.org("B", industry="Software")
    api.org("C", industry="Retail")
    api.org("D")
    assert client.get("/api/organizations/industries").json() == ["Retail", "Software"]
