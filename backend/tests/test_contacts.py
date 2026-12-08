"""Contacts API: R-CON-1, R-TAB-3, R-TAB-6, R-DEL-3."""

import pytest


def test_new_contacts_are_leads_and_need_no_organization(client):
    response = client.post("/api/contacts", json={"name": "Priya Shah", "email": "priya@example.com"})
    assert response.status_code == 201
    contact = response.json()
    assert contact["status"] == "lead"
    assert contact["organization_id"] is None
    assert contact["deals"] == []


@pytest.mark.parametrize("email", ["priya", "priya@", "priya@example", "pri ya@example.com"])
def test_email_format_is_checked(client, email):
    response = client.post("/api/contacts", json={"name": "Priya", "email": email})
    assert response.status_code == 422
    assert response.json()["errors"]["email"] == "Enter an email address like name@example.com."


def test_status_and_organization_are_checked(make, client):
    bad_status = client.post("/api/contacts", json={"name": "A", "status": "vip"})
    assert bad_status.json()["errors"]["status"] == "Choose Lead, Qualified or Customer."
    missing_org = client.post("/api/contacts", json={"name": "A", "organization_id": 999})
    assert missing_org.json()["errors"]["organization_id"] == "That organization no longer exists."
    person = make.contact()
    blank = client.patch(f"/api/contacts/{person['id']}", json={"status": None})
    assert blank.status_code == 422


def test_edit_changes_only_the_fields_sent(make, client):
    org = make.org(name="Bramble")
    person = make.contact(name="Elena", email="elena@bramble.com", organization_id=org["id"])
    edited = client.patch(f"/api/contacts/{person['id']}", json={"job_title": "IT Manager"}).json()
    assert edited["email"] == "elena@bramble.com"
    assert edited["organization_name"] == "Bramble"
    cleared = client.patch(f"/api/contacts/{person['id']}", json={"organization_id": None}).json()
    assert cleared["organization_id"] is None


@pytest.fixture
def people(make):
    acme = make.org(name="Acme Widgets")
    make.contact(name="Ann Lead", status="lead", organization_id=acme["id"])
    make.contact(name="Bob Lead", status="lead")
    make.contact(name="Cat Qualified", status="qualified", organization_id=acme["id"])
    make.contact(name="Dan Customer", status="customer", job_title="Buyer")
    make.contact(name="Eve Customer", status="customer", email="eve@acme.com")


def test_status_filter_with_counts(people, client):
    response = client.get("/api/contacts", params={"status": "customer"}).json()
    assert [i["name"] for i in response["items"]] == ["Dan Customer", "Eve Customer"]
    assert response["total"] == 2
    assert response["counts"] == {"all": 5, "lead": 2, "qualified": 1, "customer": 2}


def test_counts_follow_the_search_but_not_the_status_filter(people, client):
    response = client.get("/api/contacts", params={"q": "acme", "status": "lead"}).json()
    assert [i["name"] for i in response["items"]] == ["Ann Lead"]
    assert response["counts"] == {"all": 3, "lead": 1, "qualified": 1, "customer": 1}


def test_search_covers_name_email_phone_title_and_organization(people, make, client):
    make.contact(name="Phone Person", phone="(415) 555-0199")

    def found(q):
        return [i["name"] for i in client.get("/api/contacts", params={"q": q}).json()["items"]]

    assert found("WIDGETS") == ["Ann Lead", "Cat Qualified"]
    assert found("buyer") == ["Dan Customer"]
    assert found("eve@") == ["Eve Customer"]
    assert found("555-0199") == ["Phone Person"]


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_no_organization_sorts_last_in_both_directions(people, client, direction):
    items = client.get("/api/contacts", params={"sort": "organization", "dir": direction}).json()["items"]
    orgs = [i["organization_name"] for i in items]
    assert orgs == ["Acme Widgets", "Acme Widgets", None, None, None]


def test_status_sorts_lead_qualified_customer(people, client):
    items = client.get("/api/contacts", params={"sort": "status"}).json()["items"]
    assert [i["status"] for i in items] == ["lead", "lead", "qualified", "customer", "customer"]


@pytest.mark.parametrize("sort", ["name", "job_title", "email", "phone"])
def test_text_columns_sort_both_ways(people, client, sort):
    for direction in ("asc", "desc"):
        items = client.get("/api/contacts", params={"sort": sort, "dir": direction}).json()["items"]
        values = [i[sort] for i in items if i[sort] is not None]
        assert values == sorted(values, key=str.lower, reverse=direction == "desc")


def test_options_list_the_organizations_contacts_first(make, client):
    org = make.org()
    make.contact(name="Aaron Elsewhere")
    make.contact(name="Zoe Here", organization_id=org["id"])
    options = client.get("/api/contacts/options", params={"organization_id": org["id"]}).json()
    assert [o["name"] for o in options] == ["Zoe Here", "Aaron Elsewhere"]
    plain = client.get("/api/contacts/options").json()
    assert [o["name"] for o in plain] == ["Aaron Elsewhere", "Zoe Here"]


def test_delete_removes_activities_and_status_changes_and_keeps_deals(make, client):
    person = make.contact(name="Priya Shah")
    deal = make.deal(contact_id=person["id"], stage="won")  # adds a status change
    make.deal(contact_id=person["id"])
    for _ in range(3):
        make.activity(contact_id=person["id"])
    impact = client.get(f"/api/contacts/{person['id']}/delete-impact").json()
    assert impact == {"name": "Priya Shah", "activities": 3, "deals": 2}

    assert client.delete(f"/api/contacts/{person['id']}").status_code == 204
    assert client.get(f"/api/contacts/{person['id']}").status_code == 404
    kept = client.get(f"/api/deals/{deal['id']}").json()
    assert kept["contact_id"] is None and kept["contact_name"] is None
    from sqlalchemy import func, select

    from backend import db

    with db.transaction(write=False) as conn:
        assert conn.execute(select(func.count()).select_from(db.activities)).scalar_one() == 0
        assert conn.execute(select(func.count()).select_from(db.status_changes)).scalar_one() == 0


def test_contact_page_lists_their_deals(make, client):
    person = make.contact()
    make.deal(contact_id=person["id"], name="Theirs")
    make.deal(name="Not theirs")
    page = client.get(f"/api/contacts/{person['id']}").json()
    assert [d["name"] for d in page["deals"]] == ["Theirs"]
