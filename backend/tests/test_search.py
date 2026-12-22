"""F2 to F4: the top bar's search, which finds organizations, contacts and deals by name."""

import pytest

from backend.teammates import ALEX


def search(api, typed: str) -> dict:
    response = api.get("/api/search", params={"q": typed})
    assert response.status_code == 200, response.json()
    return response.json()


def found(api, typed: str, kind: str = "organizations") -> list[str]:
    return [record["name"] for record in search(api, typed)[kind]["found"]]


@pytest.fixture
def harbor(api):
    """An organization, a contact and a deal that all have "harbor" in their names. Another
    organization comes first, so no two of them have the same id."""
    api.add("organizations", name="Northwind Traders")
    organization = api.add("organizations", name="Harbor Foods", industry="Food and drink")
    contact = api.add(
        "contacts", name="Hari Harbor", job_title="Head chef", organization_id=organization["id"]
    )
    api.add(
        "deals",
        name="Harbor van lease",
        value=9000,
        stage="Proposal",
        organization_id=organization["id"],
        contact_id=contact["id"],
    )
    return organization


def test_part_of_a_name_finds_all_three_kinds(api, harbor):
    results = search(api, "arbo")
    assert [record["name"] for record in results["organizations"]["found"]] == ["Harbor Foods"]
    assert [record["name"] for record in results["contacts"]["found"]] == ["Hari Harbor"]
    assert [record["name"] for record in results["deals"]["found"]] == ["Harbor van lease"]


def test_each_says_what_tells_it_apart(api, harbor):
    """F4: an organization's industry, a contact's job and organization, a deal's organization and stage"""
    results = search(api, "harbor")
    assert results["organizations"]["found"] == [
        {"id": harbor["id"], "name": "Harbor Foods", "industry": "Food and drink"}
    ]
    [contact] = results["contacts"]["found"]
    assert contact | {"id": 0} == {
        "id": 0,
        "name": "Hari Harbor",
        "job_title": "Head chef",
        "organization_name": "Harbor Foods",
    }
    [deal] = results["deals"]["found"]
    assert deal | {"id": 0} == {
        "id": 0,
        "name": "Harbor van lease",
        "stage": "Proposal",
        "organization_name": "Harbor Foods",
    }


def test_a_record_with_nothing_to_tell_it_apart_says_so(api):
    api.add("contacts", name="Omar Farouk")
    api.add("deals", name="Shop signs", value=100)
    [contact] = search(api, "omar")["contacts"]["found"]
    assert (contact["job_title"], contact["organization_name"]) == (None, None)
    [deal] = search(api, "signs")["deals"]["found"]
    assert (deal["stage"], deal["organization_name"]) == ("New", None)


@pytest.mark.parametrize("typed", ["HARBOR", "harbor", "hArBoR", "  harbor  "])
def test_capitals_and_spaces_around_are_ignored(api, harbor, typed):
    assert found(api, typed) == ["Harbor Foods"]


@pytest.mark.parametrize(
    ("name", "typed"),
    [
        ("CAFÉ OLÉ", "café"),
        ("café olé", "CAFÉ"),
        ("Straße Bau", "STRASSE"),
        ("Ὀδυσσεύς", "ὀδυσσεύσ"),
    ],
)
def test_accented_and_other_capitals_are_ignored_too(api, name, typed):
    api.add("organizations", name=name)
    assert found(api, typed) == [name]


def test_the_same_letter_written_two_ways_is_found(api):
    """An é typed as one character, and as an e with an accent added"""
    api.add("organizations", name="Cafe\u0301 Ole\u0301")
    assert found(api, "caf\u00e9") == ["Cafe\u0301 Ole\u0301"]


@pytest.mark.parametrize("typed", ["%", "_", "\\", "'", '"', "[a]"])
def test_every_character_stands_for_itself(api, typed):
    api.add("organizations", name="Plain Name")
    api.add("organizations", name=f"Odd {typed} Name")
    assert found(api, typed) == [f"Odd {typed} Name"]


def test_names_that_start_with_it_come_first_then_the_rest_in_name_order(api):
    for name in ["Port Harbor", "harbor lights", "Anchor and Harbor", "Harbor Foods", "Ćarbor"]:
        api.add("organizations", name=name)
    assert found(api, "harbor") == [
        "Harbor Foods",
        "harbor lights",
        "Anchor and Harbor",
        "Port Harbor",
    ]


def test_five_at_most_in_each_group_with_how_many_in_all(api):
    for number in range(12):
        api.add("contacts", name=f"Sam {number:02}")
    results = search(api, "sam")
    assert results["contacts"]["total"] == 12
    assert [contact["name"] for contact in results["contacts"]["found"]] == [
        "Sam 00",
        "Sam 01",
        "Sam 02",
        "Sam 03",
        "Sam 04",
    ]
    assert results["organizations"] == {"total": 0, "found": []}


def test_two_with_the_same_name_always_come_in_the_same_order(api):
    first = api.add("organizations", name="Harbor Foods")
    second = api.add("organizations", name="HARBOR FOODS")
    assert [o["id"] for o in search(api, "harbor")["organizations"]["found"]] == [
        first["id"],
        second["id"],
    ]


@pytest.mark.parametrize("typed", ["", "   ", "\t"])
def test_blank_text_finds_nothing(api, harbor, typed):
    empty = {"total": 0, "found": []}
    assert search(api, typed) == {"organizations": empty, "contacts": empty, "deals": empty}


def test_no_text_at_all_finds_nothing(api, harbor):
    assert api.read("search")["organizations"]["total"] == 0


def test_200_characters_are_searched_and_more_are_refused(api):
    assert search(api, "x" * 200)["organizations"]["total"] == 0
    response = api.get("/api/search", params={"q": "x" * 201})
    assert response.status_code == 422
    assert response.json()["message"] == "Search for 200 characters or fewer."


def test_the_sample_data_can_be_searched(sample_api):
    results = search(sample_api, "a")
    for kind in ("organizations", "contacts", "deals"):
        assert results[kind]["total"] > 5
        assert len(results[kind]["found"]) == 5


def test_it_needs_a_sign_in_and_a_name(api, harbor):
    api.sign_in_as(None)
    assert api.get("/api/search", params={"q": "harbor"}).status_code == 401
    api.sign_in_as("made-up-new")
    assert api.get("/api/search", params={"q": "harbor"}).status_code == 403
    api.sign_in_as(ALEX)
    assert found(api, "harbor") == ["Harbor Foods"]
