"""Organizations API: R-ORG-1, R-TAB-1 to R-TAB-3, R-DEL-1, R-DEL-2."""

import pytest


def test_add_edit_get_and_delete(client):
    created = client.post(
        "/api/organizations",
        json={"name": "  Northwind Logistics ", "website": "www.northwind.com", "industry": "Logistics"},
    )
    assert created.status_code == 201
    org = created.json()
    assert org["name"] == "Northwind Logistics"
    assert org["notes"] is None

    edited = client.patch(f"/api/organizations/{org['id']}", json={"notes": "Renewal in December"})
    assert edited.status_code == 200
    assert edited.json()["notes"] == "Renewal in December"
    assert edited.json()["website"] == "www.northwind.com"

    page = client.get(f"/api/organizations/{org['id']}").json()
    assert page["name"] == "Northwind Logistics"
    assert page["contacts"] == [] and page["deals"] == []

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    missing = client.get(f"/api/organizations/{org['id']}")
    assert missing.status_code == 404
    assert client.patch(f"/api/organizations/{org['id']}", json={"name": "x"}).status_code == 404
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 404


@pytest.mark.parametrize(
    "body, field, message",
    [
        ({}, "name", "Enter a name."),
        ({"name": "   "}, "name", "Enter a name."),
        ({"name": "x" * 201}, "name", "Use 200 characters or fewer."),
        ({"name": "Ok", "notes": "x" * 5001}, "notes", "Use 5,000 characters or fewer."),
    ],
)
def test_add_checks_the_fields(client, body, field, message):
    response = client.post("/api/organizations", json=body)
    assert response.status_code == 422
    assert response.json()["errors"][field] == message


def test_limits_allow_the_maximum(client):
    response = client.post("/api/organizations", json={"name": "x" * 200, "notes": "y" * 5000})
    assert response.status_code == 201


def test_edit_can_not_blank_the_name(make, client):
    org = make.org()
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": ""})
    assert response.status_code == 422
    assert response.json()["errors"]["name"] == "Enter a name."


def names(response) -> list[str]:
    return [item["name"] for item in response.json()["items"]]


def test_search_is_case_insensitive_on_name_industry_and_website(make, client):
    make.org(name="Bramble Health", industry="Healthcare", website="bramble.com")
    make.org(name="Kestrel", industry="Manufacturing", website="www.kestrelmfg.com")
    make.org(name="Oakline", industry="Retail", website="oakline.io")
    assert names(client.get("/api/organizations", params={"q": "bRAMBLE"})) == ["Bramble Health"]
    assert names(client.get("/api/organizations", params={"q": "manufact"})) == ["Kestrel"]
    assert names(client.get("/api/organizations", params={"q": ".IO"})) == ["Oakline"]
    assert names(client.get("/api/organizations", params={"q": "e"})) == ["Bramble Health", "Kestrel", "Oakline"]


def test_search_matches_percent_and_underscore_literally(make, client):
    make.org(name="Growth 50% Club")
    make.org(name="Growth 500 Club")
    make.org(name="Snake_case Ltd")
    make.org(name="Snakescase Ltd")
    assert names(client.get("/api/organizations", params={"q": "50%"})) == ["Growth 50% Club"]
    assert names(client.get("/api/organizations", params={"q": "e_c"})) == ["Snake_case Ltd"]


@pytest.fixture
def varied(make):
    """Organizations with different counts and values, and some blanks."""
    rows = []
    for i, (name, industry, website) in enumerate(
        [
            ("alpha", "Retail", "a.com"),
            ("Bravo", None, "b.com"),
            ("charlie", "Legal", None),
            ("Delta", "healthcare", "d.com"),
            ("echo", "Retail", "e.com"),
        ]
    ):
        org = make.org(name=name, industry=industry, website=website)
        for _ in range(i % 3):
            make.contact(organization_id=org["id"])
        for j in range(i):
            make.deal(organization_id=org["id"], value=1000 * (i + j), stage="new")
        make.deal(organization_id=org["id"], value=99_000, stage="won")
        rows.append(org)
    return rows


@pytest.mark.parametrize("sort", ["name", "industry", "website", "contacts", "open_deals", "open_value"])
@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_each_column_sorts_both_ways(varied, client, sort, direction):
    items = client.get("/api/organizations", params={"sort": sort, "dir": direction}).json()["items"]
    values = [item[sort] for item in items]
    present = [v for v in values if v is not None]
    key = (lambda v: v.lower()) if isinstance(present[0], str) else (lambda v: v)
    assert present == sorted(present, key=key, reverse=direction == "desc")
    # Blanks go last in both directions.
    assert values[len(present):] == [None] * (len(values) - len(present))


def test_list_counts_contacts_open_deals_and_open_value(varied, client):
    items = {i["name"]: i for i in client.get("/api/organizations").json()["items"]}
    assert items["Delta"]["contacts"] == 0
    assert items["echo"]["contacts"] == 1
    assert items["echo"]["open_deals"] == 4
    assert items["echo"]["open_value"] == 4000 + 5000 + 6000 + 7000
    assert items["alpha"]["open_value"] == 0


def test_pages_never_overlap(make, client):
    for i in range(60):
        make.org(name=f"Same name", industry=["A", "B", None][i % 3])
    seen = []
    for page in (1, 2, 3):
        response = client.get(
            "/api/organizations", params={"sort": "industry", "page": page, "size": 25}
        ).json()
        assert response["total"] == 60
        seen += [item["id"] for item in response["items"]]
    assert len(seen) == 60 == len(set(seen))


@pytest.mark.parametrize("size", [25, 50, 100])
def test_page_sizes(make, client, size):
    for _ in range(30):
        make.org()
    response = client.get("/api/organizations", params={"size": size}).json()
    assert response["total"] == 30
    assert len(response["items"]) == min(size, 30)


@pytest.mark.parametrize(
    "params, field",
    [
        ({"sort": "notes"}, "sort"),
        ({"size": 10}, "size"),
        ({"dir": "up"}, "dir"),
        ({"page": 0}, "page"),
        ({"page": "two"}, "page"),
    ],
)
def test_unknown_sort_size_or_page_gives_422(client, params, field):
    response = client.get("/api/organizations", params=params)
    assert response.status_code == 422
    assert field in response.json()["errors"]


def test_options_return_at_most_20_matches(make, client):
    for i in range(25):
        make.org(name=f"Picker {i:02d}")
    make.org(name="Other")
    options = client.get("/api/organizations/options", params={"q": "pick"}).json()
    assert len(options) == 20
    assert options[0]["name"] == "Picker 00"
    assert set(options[0]) == {"id", "name"}


def test_industries_are_distinct_and_sorted(make, client):
    for industry in ["Retail", "legal", "Retail", None, "Healthcare"]:
        make.org(industry=industry)
    assert client.get("/api/industries").json() == ["Healthcare", "legal", "Retail"]


def test_delete_impact_counts(make, client):
    org = make.org(name="Northwind Logistics")
    for _ in range(4):
        make.contact(organization_id=org["id"])
    for _ in range(3):
        make.deal(organization_id=org["id"])
    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {"name": "Northwind Logistics", "contacts": 4, "deals": 3}


def test_delete_keeps_contacts_and_deals_with_no_organization(make, client):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], contact_id=person["id"])
    client.delete(f"/api/organizations/{org['id']}")
    contact_after = client.get(f"/api/contacts/{person['id']}").json()
    deal_after = client.get(f"/api/deals/{deal['id']}").json()
    assert contact_after["organization_id"] is None
    assert contact_after["organization_name"] is None
    assert deal_after["organization_id"] is None
    assert deal_after["contact_id"] == person["id"]


def test_organization_page_lists_its_contacts_and_deals(make, client):
    org = make.org()
    make.contact(organization_id=org["id"], name="Zed")
    make.contact(organization_id=org["id"], name="amy")
    make.deal(organization_id=org["id"], name="Won one", stage="won")
    make.deal(organization_id=org["id"], name="Open one", stage="proposal")
    page = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in page["contacts"]] == ["amy", "Zed"]
    assert [d["name"] for d in page["deals"]] == ["Open one", "Won one"]
