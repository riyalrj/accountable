"""Who may call the API, what it says to an address it doesn't know, and /app-settings."""

import re

import pytest

from backend.teammates import TEAMMATES

SIGNED_OUT = {"message": "Sign in to carry on.", "fields": {}}


def every_api_route(api) -> list[tuple[str, str]]:
    """Each method and address under /api, from the app's own list, with 1 for each id.

    The list is the description of the API that FastAPI makes, which the app doesn't publish.
    """
    return [
        (method.upper(), re.sub(r"\{\w+\}", "1", path))
        for path, methods in api.app.openapi()["paths"].items()
        if path.startswith("/api")
        for method in methods
    ]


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


class TestSignedOut:
    """U1: every request under /api is refused, before FastAPI reads any of it."""

    @pytest.fixture(autouse=True)
    def signed_out(self, api):
        api.sign_in_as(None)

    def test_every_route_is_refused(self, api):
        routes = every_api_route(api)
        assert len(routes) > 20
        for method, address in routes:
            response = api.request(method, address, json={})
            assert (method, address, response.status_code) == (method, address, 401)
            assert response.json() == SIGNED_OUT

    @pytest.mark.parametrize(
        ("method", "address", "body"),
        [
            ("POST", "/api/deals", "{"),
            ("PUT", "/api/deals", None),
            ("GET", "/api/nothing-here", None),
            ("GET", "/api", None),
            ("GET", "/api/deals/99999999999999", None),
        ],
    )
    def test_broken_json_a_wrong_method_and_an_unknown_address_too(
        self, api, method, address, body
    ):
        response = api.request(method, address, content=body)
        assert response.status_code == 401
        assert response.json() == SIGNED_OUT

    @pytest.mark.parametrize(
        "header",
        ["Bearer", "Bearer ", "made-up-alex", "Basic made-up-alex", "Bearer made-up-nobody"],
    )
    def test_a_token_that_isnt_a_teammates_is_refused(self, api, header):
        assert api.get("/api/stages", headers={"Authorization": header}).status_code == 401

    def test_the_settings_for_the_sign_in_screen_need_no_sign_in(self, api):
        assert api.get("/app-settings").status_code == 200

    @pytest.mark.parametrize("address", ["/openapi.json", "/docs", "/redoc"])
    def test_there_is_no_description_of_the_api(self, api, address):
        assert api.get(address).status_code == 404


def test_app_settings_lists_the_teammates_and_the_time_zone(api):
    """U9: the one with no name yet is listed with none."""
    assert api.get("/app-settings").json() == {
        "time_zone": "America/New_York",
        "teammates": [
            {"user_id": "made-up-alex", "name": "Alex Rivera"},
            {"user_id": "made-up-jordan", "name": "Jordan Lee"},
            {"user_id": "made-up-sam", "name": "Sam Whitfield"},
            {"user_id": "made-up-new", "name": None},
        ],
    }


def test_every_teammate_can_sign_in(api):
    for user_id in TEAMMATES:
        api.sign_in_as(user_id)
        assert api.get("/api/me").status_code == 200


@pytest.mark.parametrize("host", ["evil.example", "192.168.1.20:8000", "localhost.evil.example"])
def test_other_host_names_are_refused(api, host):
    assert api.get("/api/stages", headers={"Host": host}).status_code == 403
    assert api.get("/app-settings", headers={"Host": host}).status_code == 403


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
    assert api.get("/app-settings", headers=headers).status_code == 403


def test_another_website_cannot_undo_a_move(api):
    """Undo sends no data, so accepting only JSON wouldn't be enough to protect it."""
    deal = api.add("deals", name="Scanners", value=1)
    moved = api.move(deal, "Won")
    address = f"/api/stage-changes/{moved['stage_change_id']}/undo"
    assert api.post(address, headers={"Origin": "https://evil.example"}).status_code == 403
    assert api.read(f"deals/{deal['id']}")["stage"] == "Won"
