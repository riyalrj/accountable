import pytest


def test_a_failed_check_returns_each_field_in_plain_words(client):
    response = client.post("/api/deals", json={"name": "  ", "value": -5, "probability": 150})
    assert response.status_code == 422
    assert response.json() == {
        "errors": {
            "name": "Enter a name",
            "organization_id": "Choose an organization",
            "value": "Enter a whole number of dollars, 0 or more",
            "probability": "Enter a probability from 0 to 100",
        }
    }


def test_our_own_checks_use_the_same_shape(api, client):
    response = client.post("/api/contacts", json={"name": "Maya Chen", "email": "maya-at-example"})
    assert response.status_code == 422
    assert response.json() == {"errors": {"email": "Enter a valid email address, such as name@example.com"}}

    response = client.post("/api/contacts", json={"name": "Maya Chen", "organization_id": 999})
    assert response.json() == {"errors": {"organization_id": "Choose an organization from the list"}}


def test_a_body_that_isnt_an_object(client):
    response = client.post("/api/organizations", json=["not", "an", "object"])
    assert response.status_code == 422
    assert "body" in response.json()["errors"]


def test_bad_list_parameters(client):
    assert client.get("/api/deals?page=0").json() == {"errors": {"page": "Enter a page number, 1 or more"}}
    assert client.get("/api/deals?order=sideways").json() == {"errors": {"order": "Choose asc or desc"}}


@pytest.fixture
def records(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"])
    activity = api.activity(deal_id=deal["id"])
    return {"organization": org, "contact": contact, "deal": deal, "activity": activity}


MISSING_ROUTES = [
    ("get", "/api/organizations/999"),
    ("patch", "/api/organizations/999"),
    ("delete", "/api/organizations/999"),
    ("get", "/api/organizations/999/delete-preview"),
    ("get", "/api/contacts/999"),
    ("patch", "/api/contacts/999"),
    ("delete", "/api/contacts/999"),
    ("get", "/api/contacts/999/delete-preview"),
    ("get", "/api/contacts/999/timeline"),
    ("get", "/api/deals/999"),
    ("patch", "/api/deals/999"),
    ("delete", "/api/deals/999"),
    ("get", "/api/deals/999/delete-preview"),
    ("get", "/api/deals/999/timeline"),
    ("post", "/api/deals/999/move"),
    ("patch", "/api/activities/999"),
    ("delete", "/api/activities/999"),
]


@pytest.mark.parametrize(("method", "path"), MISSING_ROUTES)
def test_a_missing_record_returns_404(client, records, method, path):
    body = {"stage": "new", "before_id": None} if path.endswith("/move") else {}
    kwargs = {"json": body} if method in ("patch", "post") else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not found"}
