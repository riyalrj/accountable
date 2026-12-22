"""Adding, reading, changing and deleting every kind of record."""

import json

import pytest

ORGANIZATION = {
    "name": "Harbor Foods",
    "website": "https://harborfoods.example",
    "industry": "Food and drink",
    "notes": "Two warehouses",
}
CONTACT = {
    "name": "Priya Shah",
    "email": "priya@harborfoods.example",
    "phone": "(212) 555-0142",
    "job_title": "Warehouse Manager",
    "status": "qualified",
}
DEAL = {"name": "Warehouse scanners", "value": 46000, "close_date": "2027-01-15"}
ACTIVITY = {"type": "call", "description": "Asked for a quote", "follow_up_date": "2026-12-21"}


def has(record: dict, values: dict) -> bool:
    return values.items() <= record.items()


@pytest.mark.parametrize(
    ("kind", "values", "change"),
    [
        ("organizations", ORGANIZATION, {"industry": "Wholesale"}),
        ("contacts", CONTACT, {"job_title": "Buyer"}),
        ("deals", DEAL, {"value": 50000}),
    ],
)
def test_a_record_can_be_added_read_changed_and_deleted(api, kind, values, change):
    added = api.add(kind, **values)
    assert has(added, values)
    assert has(api.read(f"{kind}/{added['id']}"), values)
    assert [record["id"] for record in api.read(kind)] == [added["id"]]

    changed = api.change(f"{kind}/{added['id']}", **change)
    assert changed == added | change
    assert has(api.read(f"{kind}/{added['id']}"), values | change)

    assert api.delete(f"/api/{kind}/{added['id']}").status_code == 204
    assert api.read(kind) == []


@pytest.mark.parametrize("kind", ["contacts", "deals"])
def test_an_activity_can_be_added_read_changed_and_deleted(api, kind):
    record = api.add(kind, **(CONTACT if kind == "contacts" else DEAL))
    link = {"contact_id" if kind == "contacts" else "deal_id": record["id"]}
    added = api.add("activities", **ACTIVITY, **link)
    assert has(added, ACTIVITY | link)
    assert added["at"] == "2026-12-18T" + added["at"][11:]

    api.change(f"activities/{added['id']}", description="Asked for two quotes", type="email")
    (entry,) = api.read(f"{kind}/{record['id']}/timeline")
    assert (entry["type"], entry["description"]) == ("email", "Asked for two quotes")

    assert api.delete(f"/api/activities/{added['id']}").status_code == 204
    assert api.read(f"{kind}/{record['id']}/timeline") == []


def test_lists_and_pages_show_linked_names_and_counts(api):
    harbor = api.add("organizations", **ORGANIZATION)
    priya = api.add("contacts", **CONTACT, organization_id=harbor["id"])
    links = {"organization_id": harbor["id"], "contact_id": priya["id"]}
    deal = api.add("deals", **DEAL, **links)
    api.add("deals", name="Shelving", value=1000, stage="Won", organization_id=harbor["id"])
    api.add("activities", **ACTIVITY, contact_id=priya["id"])
    api.add("activities", **ACTIVITY, deal_id=deal["id"])
    api.change(f"deals/{deal['id']}", stage="Qualified")

    (organization,) = api.read("organizations")
    counts = {"contact_count": 1, "open_deal_count": 1, "open_value": 46000}
    assert has(organization, counts)
    page = api.read(f"organizations/{harbor['id']}")
    assert has(page, counts)
    assert [contact["name"] for contact in page["contacts"]] == ["Priya Shah"]
    assert {deal["name"] for deal in page["deals"]} == {"Warehouse scanners", "Shelving"}

    assert api.read("contacts")[0]["organization_name"] == "Harbor Foods"
    page = api.read(f"contacts/{priya['id']}")
    assert [deal["name"] for deal in page["deals"]] == ["Warehouse scanners"]
    assert page["activity_count"] == 1

    page = api.read(f"deals/{deal['id']}")
    assert has(page, {"organization_name": "Harbor Foods", "contact_name": "Priya Shah"})
    assert has(page, {"activity_count": 1, "stage_change_count": 1})


def test_organizations_and_contacts_are_in_name_order_and_deals_are_newest_first(api, set_clock):
    for hour, name in enumerate(["beta", "Alpha", "Gamma"]):
        set_clock(2026, 12, 18, 9 + hour)
        for kind in ("organizations", "contacts", "deals"):
            api.add(kind, name=name, **({"value": 1} if kind == "deals" else {}))
    names = {
        kind: [record["name"] for record in api.read(kind)]
        for kind in ("organizations", "contacts", "deals")
    }
    assert names["organizations"] == names["contacts"] == ["Alpha", "beta", "Gamma"]
    assert names["deals"] == ["Gamma", "Alpha", "beta"]


class TestDeleting:
    @pytest.fixture
    def linked(self, api):
        harbor = api.add("organizations", **ORGANIZATION)
        priya = api.add("contacts", **CONTACT, organization_id=harbor["id"])
        links = {"organization_id": harbor["id"], "contact_id": priya["id"]}
        deal = api.add("deals", **DEAL, **links)
        api.add("activities", type="note", description="On the contact", contact_id=priya["id"])
        api.add("activities", type="note", description="On the deal", deal_id=deal["id"])
        api.change(f"deals/{deal['id']}", stage="Proposal")
        return harbor, priya, deal

    def test_an_organization_keeps_its_contacts_and_deals(self, api, linked):
        harbor, priya, deal = linked
        assert api.delete(f"/api/organizations/{harbor['id']}").status_code == 204
        no_organization = {"organization_id": None, "organization_name": None}
        assert has(api.read(f"contacts/{priya['id']}"), no_organization | CONTACT)
        assert has(api.read(f"deals/{deal['id']}"), no_organization | DEAL)
        assert len(api.read(f"deals/{deal['id']}/timeline")) == 2

    def test_a_contact_takes_their_activities_and_keeps_their_deals(self, api, linked):
        _, priya, deal = linked
        assert api.delete(f"/api/contacts/{priya['id']}").status_code == 204
        assert has(api.read(f"deals/{deal['id']}"), {"contact_id": None, "contact_name": None})
        assert len(api.read(f"deals/{deal['id']}/timeline")) == 2
        descriptions = [entry.get("description") for entry in api.read("dashboard")["recent"]]
        assert "On the deal" in descriptions
        assert "On the contact" not in descriptions

    def test_a_deal_takes_its_activities_and_stage_changes(self, api, linked):
        harbor, priya, deal = linked
        assert api.delete(f"/api/deals/{deal['id']}").status_code == 204
        assert has(api.read(f"contacts/{priya['id']}"), {"organization_id": harbor["id"]})
        assert has(api.read(f"organizations/{harbor['id']}"), ORGANIZATION)
        recent = api.read("dashboard")["recent"]
        assert [entry["description"] for entry in recent] == ["On the contact"]


class TestWrongValues:
    LONG = "x" * 201
    EMAIL = "Enter an email address like name@example.com."
    WEBSITE = "Enter a web address like https://example.com."
    DOLLARS = "Enter a whole number of dollars, 0 or more."
    PERCENT = "Enter a whole number from 0 to 100."

    @pytest.mark.parametrize(
        ("kind", "values", "field", "message"),
        [
            ("organizations", {}, "name", "Enter the organization's name."),
            ("organizations", {"name": "   "}, "name", "Enter the organization's name."),
            ("organizations", {"name": LONG}, "name", "Use 200 characters or fewer."),
            ("organizations", {"notes": "x" * 5001}, "notes", "Use 5,000 characters or fewer."),
            ("organizations", {"website": "not a website"}, "website", WEBSITE),
            ("organizations", {"website": "javascript:alert(1)"}, "website", WEBSITE),
            ("organizations", {"website": "mailto:a@b.example"}, "website", WEBSITE),
            ("organizations", {"website": "ftp://b.example"}, "website", WEBSITE),
            ("organizations", {"website": "https://"}, "website", WEBSITE),
            ("contacts", {}, "name", "Enter the contact's name."),
            ("contacts", {"email": "priya"}, "email", EMAIL),
            ("contacts", {"status": "vip"}, "status", "Choose lead, qualified or customer."),
            ("contacts", {"organization_id": "x"}, "organization_id", "Choose one from the list."),
            ("deals", {}, "name", "Enter the deal's name."),
            ("deals", {}, "value", DOLLARS),
            ("deals", {"value": -1}, "value", DOLLARS),
            ("deals", {"value": 10.5}, "value", DOLLARS),
            ("deals", {"value": "lots"}, "value", DOLLARS),
            ("deals", {"value": 1_000_000_000}, "value", "Enter $999,999,999 or less."),
            ("deals", {"probability": 101}, "probability", PERCENT),
            ("deals", {"probability": -1}, "probability", PERCENT),
            ("deals", {"stage": "Maybe"}, "stage", "Choose a stage."),
            ("deals", {"close_date": "2026-02-30"}, "close_date", "Enter a date."),
            ("deals", {"close_date": "soon"}, "close_date", "Enter a date."),
            ("deals", {"close_date": "0026-12-18"}, "close_date", "Check the year."),
            ("deals", {"nickname": "x"}, "nickname", "This can't be saved here."),
        ],
    )
    def test_each_gets_a_plain_message_beside_its_field(self, api, kind, values, field, message):
        response = api.post(f"/api/{kind}", json=values)
        assert response.status_code == 422
        assert response.json()["fields"][field] == message
        assert api.read(kind) == []

    @pytest.mark.parametrize(
        ("values", "field", "message"),
        [
            ({"description": ""}, "description", "Say what happened."),
            ({"type": "fax"}, "type", "Choose note, call or email."),
            (
                {"happened_at": "2026-12-19T12:00:00Z"},
                "happened_at",
                "This can't be in the future. For something still to do, set a follow-up date.",
            ),
            ({"happened_at": "yesterday"}, "happened_at", "Enter a date and time."),
            ({"follow_up_date": "2026-13-01"}, "follow_up_date", "Enter a date."),
            ({"contact_id": None}, "contact_id", "Choose one contact or one deal."),
            ({"deal_id": 1}, "contact_id", "Choose one contact or one deal."),
        ],
    )
    def test_in_an_activity(self, api, values, field, message):
        contact = api.add("contacts", **CONTACT)
        response = api.post(
            "/api/activities", json=ACTIVITY | {"contact_id": contact["id"]} | values
        )
        assert response.status_code == 422
        assert response.json()["fields"] == {field: message}
        assert api.read(f"contacts/{contact['id']}/timeline") == []

    def test_when_editing_the_same_checks_apply(self, api):
        deal = api.add("deals", **DEAL)
        response = api.patch(f"/api/deals/{deal['id']}", json={"name": "", "value": -5})
        assert response.status_code == 422
        assert set(response.json()["fields"]) == {"name", "value"}
        assert has(api.read(f"deals/{deal['id']}"), DEAL)

    @pytest.mark.parametrize(
        ("kind", "values", "required"),
        [
            ("organizations", ORGANIZATION, ["name"]),
            ("contacts", CONTACT, ["name", "status"]),
            ("deals", DEAL, ["name", "stage", "value", "probability"]),
        ],
    )
    def test_an_edit_cannot_empty_a_required_field(self, api, kind, values, required):
        record = api.add(kind, **values)
        response = api.patch(f"/api/{kind}/{record['id']}", json=dict.fromkeys(required))
        assert response.status_code == 422
        assert set(response.json()["fields"]) == set(required)
        assert api.read(kind) == [record]

    def test_a_link_to_a_deleted_record_is_refused(self, api):
        harbor = api.add("organizations", **ORGANIZATION)
        api.delete(f"/api/organizations/{harbor['id']}")
        response = api.post("/api/deals", json=DEAL | {"organization_id": harbor["id"]})
        assert response.status_code == 422
        assert response.json()["fields"] == {
            "organization_id": "This one has been deleted. Choose another."
        }

    @pytest.mark.parametrize("field", ["name", "website", "industry", "notes"])
    def test_half_an_emoji_is_refused(self, api, field):
        sent = json.dumps(ORGANIZATION | {field: "Harbor \ud83d.example"})
        headers = {"Content-Type": "application/json"}
        response = api.post("/api/organizations", content=sent, headers=headers)
        assert response.status_code == 422
        message = "This has a character that can't be saved. Type it again."
        assert response.json()["fields"] == {field: message}
        assert api.add("organizations", name="Harbor \U0001f41f")["name"] == "Harbor \U0001f41f"

    @pytest.mark.parametrize("field", ["name", "industry", "notes"])
    def test_the_hidden_character_number_0_is_refused(self, api, field):
        """Postgres can't store it, so it gave a 500 there."""
        response = api.post("/api/organizations", json=ORGANIZATION | {field: "Harbor\x00 Foods"})
        assert response.status_code == 422
        message = "This has a character that can't be saved. Type it again."
        assert response.json()["fields"] == {field: message}

    def test_something_unreadable_gets_a_message_too(self, api):
        response = api.post("/api/deals", content="{", headers={"Content-Type": "application/json"})
        assert response.status_code == 422
        assert response.json() == {"message": "This request couldn't be read.", "fields": {}}


@pytest.mark.parametrize("kind", ["organization", "contact", "deal"])
def test_a_record_that_is_gone_returns_a_404(api, kind):
    message = f"This {kind} doesn't exist. It may have been deleted."
    address = f"/api/{kind}s/7"
    responses = [api.get(address), api.patch(address, json={"name": "A"}), api.delete(address)]
    if kind != "organization":
        responses.append(api.get(f"{address}/timeline"))
    for response in responses:
        assert response.status_code == 404
        assert response.json()["message"] == message


@pytest.mark.parametrize(
    "id", ["abc", "0", "-1", "99999999999999999999", "99999999999", "2147483648"]
)
def test_an_id_that_makes_no_sense_returns_a_404(api, id):
    """Postgres keeps ids in 4 bytes, so a larger one gave a 500 there."""
    assert api.get(f"/api/deals/{id}").status_code == 404
    assert api.patch(f"/api/deals/{id}/move", json={}).status_code in (404, 405)


@pytest.mark.parametrize("id", [99999999999, 2147483648])
def test_a_link_to_an_id_that_makes_no_sense_is_refused(api, id):
    response = api.post("/api/contacts", json={"name": "Priya", "organization_id": id})
    assert response.status_code == 422
    assert response.json()["fields"] == {"organization_id": "Choose one from the list."}


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("harborfoods.example", "https://harborfoods.example"),
        ("  www.harborfoods.example/about ", "https://www.harborfoods.example/about"),
        ("harborfoods.example:8080", "https://harborfoods.example:8080"),
        ("http://harborfoods.example", "http://harborfoods.example"),
        ("", None),
    ],
)
def test_https_is_added_to_a_website_that_needs_it(api, typed, saved):
    assert api.add("organizations", name="Harbor Foods", website=typed)["website"] == saved


def test_leaving_a_field_out_keeps_it_and_sending_it_empty_clears_it(api):
    harbor = api.add("organizations", **ORGANIZATION)
    priya = api.add("contacts", **CONTACT, organization_id=harbor["id"])
    changed = api.change(f"contacts/{priya['id']}", email="", organization_id=None)
    assert has(changed, {"email": None, "organization_id": None, "organization_name": None})
    assert has(changed, {"phone": CONTACT["phone"], "job_title": CONTACT["job_title"]})
    assert api.change(f"contacts/{priya['id']}") == changed


def test_a_new_contact_is_a_lead_unless_it_says_otherwise(api):
    assert api.add("contacts", name="Leo Fontaine")["status"] == "lead"


def test_removing_the_follow_up_date_clears_done(api):
    contact = api.add("contacts", **CONTACT)
    added = api.add("activities", **ACTIVITY, contact_id=contact["id"])
    address = f"activities/{added['id']}"
    assert api.change(address, done=True)["done"] is True
    assert api.change(address, follow_up_date=None)["done"] is False
    assert api.change(address, done=True)["done"] is False


def test_a_done_follow_up_given_a_new_date_is_to_do_again(api):
    contact = api.add("contacts", **CONTACT)
    added = api.add("activities", **ACTIVITY, done=True, contact_id=contact["id"])
    address = f"activities/{added['id']}"
    same_date = {
        "description": "Asked for two quotes",
        "follow_up_date": ACTIVITY["follow_up_date"],
    }
    assert api.change(address, **same_date)["done"] is True
    assert api.read("dashboard")["follow_ups"] == []

    assert api.change(address, follow_up_date="2026-12-24")["done"] is False
    assert [f["id"] for f in api.read("dashboard")["follow_ups"]] == [added["id"]]
    assert api.change(address, follow_up_date="2026-12-28", done=True)["done"] is True


def test_an_activity_can_be_dated_in_the_past(api):
    contact = api.add("contacts", **CONTACT)
    values = ACTIVITY | {"happened_at": "2026-12-01T18:30:00+02:00", "contact_id": contact["id"]}
    assert api.add("activities", **values)["at"] == "2026-12-01T16:30:00.000Z"


def test_names_are_in_order_ignoring_capitals_and_accents_the_same_way(api):
    """Postgres puts names in its own order, which changes with the server's language."""
    for name in ["Émile", "zeta", "Café", "café", "CAFE", "Zebra", "alpha", "Ångström"]:
        api.add("contacts", name=name)
        api.add("organizations", name=name)
    expected = ["alpha", "CAFE", "Café", "café", "Zebra", "zeta", "Ångström", "Émile"]
    assert [contact["name"] for contact in api.read("contacts")] == expected
    assert [organization["name"] for organization in api.read("organizations")] == expected


def test_an_organizations_page_lists_its_contacts_in_name_order(api):
    harbor = api.add("organizations", name="Harbor Foods")
    for name in ["beta", "Alpha", "Gamma"]:
        api.add("contacts", name=name, organization_id=harbor["id"])
    page = api.read(f"organizations/{harbor['id']}")
    assert [contact["name"] for contact in page["contacts"]] == ["Alpha", "beta", "Gamma"]


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_a_record_says_who_added_it_and_who_last_changed_it(api, kind):
    values = {"name": "Harbor"} | ({"value": 1} if kind == "deals" else {})
    added = api.add(kind, **values)
    assert (added["created_by_name"], added["updated_by_name"]) == ("Alex Rivera", "Alex Rivera")
    assert added["updated_at"] == added["created_at"]
    for listed in api.read(kind):
        assert listed["created_by_name"] == "Alex Rivera"
