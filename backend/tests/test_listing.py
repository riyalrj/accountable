"""Search, sort and paging, run against all three lists."""

from datetime import date

import pytest

LISTS = ["organizations", "contacts", "deals"]

SORTABLE = {
    "organizations": ["name", "industry", "website", "contacts", "open_deals", "open_value"],
    "contacts": ["name", "organization", "job_title", "email", "phone", "status"],
    "deals": ["name", "organization", "contact", "stage", "value", "probability", "close_date"],
}


def names(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


@pytest.fixture
def data(api):
    """A small set of records with known names, for checking search and sort."""
    halden = api.org("Halden Foods", industry="Retail", website="haldenfoods.example.com")
    orrin = api.org("Orrin Analytics", industry="Software", website="https://orrin.example.com")
    blank = api.org("Zephyr 100% Ltd")
    maya = api.contact(
        "Maya Chen",
        email="maya@haldenfoods.example.com",
        phone="(555) 555-0101",
        job_title="Head of Operations",
        organization_id=halden["id"],
        status="customer",
    )
    ben = api.contact(
        "Ben Achterberg",
        email="ben@orrin.example.com",
        job_title="Finance Director",
        organization_id=orrin["id"],
        status="qualified",
    )
    api.contact("Under_score Lead")
    api.deal(
        halden["id"], "Renewal 2027", value=48000, contact_id=maya["id"], stage="proposal", close_date="2026-12-12"
    )
    api.deal(
        orrin["id"], "Analyst seats", value=36000, contact_id=ben["id"], stage="qualified", close_date="2026-12-20"
    )
    api.deal(blank["id"], "Discount 50% off", value=1000, stage="won", close_date="2026-11-01")
    return {"halden": halden, "orrin": orrin, "maya": maya, "ben": ben}


@pytest.mark.parametrize(
    ("path", "query", "expected"),
    [
        ("organizations", "HALDEN", ["Halden Foods"]),
        ("organizations", "software", ["Orrin Analytics"]),
        ("organizations", "orrin.EXAMPLE", ["Orrin Analytics"]),
        ("contacts", "maya", ["Maya Chen"]),
        ("contacts", "BEN@ORRIN", ["Ben Achterberg"]),
        ("contacts", "555-0101", ["Maya Chen"]),
        ("contacts", "finance director", ["Ben Achterberg"]),
        ("contacts", "halden foods", ["Maya Chen"]),
        ("deals", "renewal", ["Renewal 2027"]),
        ("deals", "orrin analytics", ["Analyst seats"]),
        ("deals", "MAYA", ["Renewal 2027"]),
    ],
)
def test_search_ignores_case_and_matches_each_field(client, data, path, query, expected):
    assert names(client.get(f"/api/{path}", params={"q": query})) == expected


@pytest.mark.parametrize(
    ("path", "query", "expected"),
    [
        ("organizations", "100%", ["Zephyr 100% Ltd"]),
        ("organizations", "%", ["Zephyr 100% Ltd"]),
        ("contacts", "_", ["Under_score Lead"]),
        ("deals", "50%", ["Discount 50% off"]),
        ("deals", "_", []),
    ],
)
def test_percent_and_underscore_are_plain_characters(client, data, path, query, expected):
    assert names(client.get(f"/api/{path}", params={"q": query})) == expected


@pytest.mark.parametrize("path", LISTS)
def test_every_allowed_column_sorts_both_ways(client, data, path):
    for column in SORTABLE[path]:
        ascending = client.get(f"/api/{path}", params={"sort": column, "order": "asc"})
        descending = client.get(f"/api/{path}", params={"sort": column, "order": "desc"})
        assert ascending.status_code == 200 and descending.status_code == 200, column
        assert ascending.json()["total"] == descending.json()["total"]


def test_sorting_follows_the_values(client, data):
    assert names(client.get("/api/organizations", params={"sort": "name", "order": "desc"})) == [
        "Zephyr 100% Ltd",
        "Orrin Analytics",
        "Halden Foods",
    ]
    assert names(client.get("/api/deals", params={"sort": "value"})) == [
        "Discount 50% off",
        "Analyst seats",
        "Renewal 2027",
    ]
    assert names(client.get("/api/organizations", params={"sort": "open_value", "order": "desc"})) == [
        "Halden Foods",
        "Orrin Analytics",
        "Zephyr 100% Ltd",
    ]


def test_stage_and_status_sort_in_their_own_order(client, data):
    assert [d["stage"] for d in client.get("/api/deals", params={"sort": "stage"}).json()["items"]] == [
        "qualified",
        "proposal",
        "won",
    ]
    assert [
        d["stage"] for d in client.get("/api/deals", params={"sort": "stage", "order": "desc"}).json()["items"]
    ] == [
        "won",
        "proposal",
        "qualified",
    ]
    assert [c["status"] for c in client.get("/api/contacts", params={"sort": "status"}).json()["items"]] == [
        "lead",
        "qualified",
        "customer",
    ]


def test_empty_values_go_last_both_ways(client, data):
    for order in ("asc", "desc"):
        listed = names(client.get("/api/organizations", params={"sort": "industry", "order": order}))
        assert listed[-1] == "Zephyr 100% Ltd"
        listed = names(client.get("/api/contacts", params={"sort": "organization", "order": order}))
        assert listed[-1] == "Under_score Lead"
        listed = names(client.get("/api/deals", params={"sort": "contact", "order": order}))
        assert listed[-1] == "Discount 50% off"


@pytest.mark.parametrize("path", LISTS)
def test_an_unknown_column_gets_a_422(client, path):
    response = client.get(f"/api/{path}", params={"sort": "secret"})
    assert response.status_code == 422
    assert response.json() == {"errors": {"sort": "You can't sort by that column"}}


def test_default_sorts(client, data):
    assert names(client.get("/api/organizations"))[0] == "Halden Foods"
    assert names(client.get("/api/contacts"))[0] == "Ben Achterberg"
    # Deals: close date, soonest first.
    assert [d["close_date"] for d in client.get("/api/deals").json()["items"]] == [
        "2026-11-01",
        "2026-12-12",
        "2026-12-20",
    ]


@pytest.fixture
def many(api):
    """60 of each, with the same value, industry and status, so only the tie-breaker orders them."""
    org = api.org("Org 000", industry="Same")
    for number in range(1, 60):
        api.org(f"Org {number:03d}", industry="Same")
        api.contact(f"Contact {number:03d}", organization_id=org["id"])
    for number in range(60):
        api.deal(org["id"], f"Deal {number:03d}", value=500, close_date=str(date(2027, 1, 1)))
    api.contact("Contact 000", organization_id=org["id"])


@pytest.mark.parametrize(("path", "sort"), [("organizations", "industry"), ("contacts", "status"), ("deals", "value")])
def test_paging_totals_and_no_row_on_two_pages(client, many, path, sort):
    seen: list[int] = []
    for page in (1, 2, 3):
        body = client.get(f"/api/{path}", params={"sort": sort, "page": page, "page_size": 25}).json()
        assert body["total"] == 60
        assert body["page"] == page and body["page_size"] == 25
        assert len(body["items"]) == (25 if page < 3 else 10)
        seen += [item["id"] for item in body["items"]]
    assert len(seen) == len(set(seen)) == 60


@pytest.mark.parametrize("path", LISTS)
def test_page_size_stops_at_100(client, path):
    body = client.get(f"/api/{path}", params={"page_size": 500}).json()
    assert body["page_size"] == 100


def test_a_page_past_the_end_is_empty(client, data):
    body = client.get("/api/organizations", params={"page": 9}).json()
    assert body["items"] == [] and body["total"] == 3
