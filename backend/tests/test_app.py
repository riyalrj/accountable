"""Who may call the API, and what it says to an address it doesn't know."""

import pytest


def test_stages_are_in_order_with_their_usual_probabilities(api):
    stages = api.get("/api/stages").json()
    assert [(stage["name"], stage["probability"]) for stage in stages] == [
        ("New", 10),
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Won", 100),
        ("Lost", 0),
    ]
    assert [stage["name"] for stage in stages if stage["open"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
    ]


def test_an_unknown_address_returns_a_json_404(api):
    response = api.get("/api/nothing-here")
    assert response.status_code == 404
    assert response.json() == {"message": "There's nothing at this address.", "fields": {}}


@pytest.mark.parametrize("host", ["evil.example", "192.168.1.20:8000", "localhost.evil.example"])
def test_other_host_names_are_refused(api, host):
    assert api.get("/api/stages", headers={"Host": host}).status_code == 403


@pytest.mark.parametrize("host", ["localhost:5173", "127.0.0.1:8000", "localhost"])
def test_the_apps_own_addresses_are_accepted(api, host):
    headers = {"Host": host, "Origin": f"http://{host}"}
    assert api.get("/api/stages", headers=headers).status_code == 200


@pytest.mark.parametrize(
    "origin",
    ["https://evil.example", "http://localhost:3000", "https://localhost.evil.example", "null"],
)
def test_requests_from_another_website_are_refused(api, origin):
    headers = {"Host": "localhost:5173", "Origin": origin}
    assert api.get("/api/stages", headers=headers).status_code == 403


def test_another_website_cannot_undo_a_move(api):
    """Undo sends no data, so accepting only JSON wouldn't be enough to protect it."""
    deal = api.add("deals", name="Scanners", value=1)
    moved = api.move(deal, "Won")
    address = f"/api/stage-changes/{moved['stage_change_id']}/undo"
    assert api.post(address, headers={"Origin": "https://evil.example"}).status_code == 403
    assert api.read(f"deals/{deal['id']}")["stage"] == "Won"
