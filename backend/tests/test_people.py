"""U6: someone signing in for the first time gives their name, once."""

import pytest

from backend.tests.test_app import every_api_route

NO_NAME_YET = {"message": "Give your name before carrying on.", "fields": {}}


@pytest.fixture
def new(api):
    """The made-up teammate who hasn't given a name."""
    api.sign_in_as("made-up-new")
    return api


def test_someone_new_has_no_name(new):
    assert new.read("me") == {"name": None}


def test_until_they_give_one_every_route_but_me_is_refused(new):
    for method, address in every_api_route(new):
        if address != "/api/me":
            response = new.request(method, address, json={})
            assert (address, response.status_code) == (address, 403)
            assert response.json() == NO_NAME_YET


def test_a_name_is_trimmed_and_then_used(new):
    response = new.post("/api/me", json={"name": "  Priya Shah "})
    assert (response.status_code, response.json()) == (200, {"name": "Priya Shah"})
    assert new.read("me") == {"name": "Priya Shah"}
    assert new.add("organizations", name="Harbor Foods")["created_by_name"] == "Priya Shah"


@pytest.mark.parametrize(
    ("sent", "message"),
    [
        ({}, "Enter your name."),
        ({"name": "   "}, "Enter your name."),
        ({"name": None}, "Enter your name."),
        ({"name": "A" * 201}, "Use 200 characters or fewer."),
        ({"name": "Priya", "user_id": "made-up-alex"}, "This can't be saved here."),
    ],
)
def test_a_name_is_required(new, sent, message):
    response = new.post("/api/me", json=sent)
    assert response.status_code == 422
    assert message in response.json()["fields"].values()
    assert new.read("me") == {"name": None}


def test_its_asked_for_once_and_the_first_one_stays(new):
    """Such as when two tabs both ask."""
    new.post("/api/me", json={"name": "Priya Shah"})
    response = new.post("/api/me", json={"name": "Someone Else"})
    assert response.json() == {"name": "Priya Shah"}
    assert new.read("me") == {"name": "Priya Shah"}


def test_the_sign_in_screen_lists_the_name_once_its_given(new):
    new.post("/api/me", json={"name": "Priya Shah"})
    listed = {
        mate["user_id"]: mate["name"] for mate in new.get("/app-settings").json()["teammates"]
    }
    assert listed["made-up-new"] == "Priya Shah"
