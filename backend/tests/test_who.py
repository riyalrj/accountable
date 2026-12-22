"""U10: who added each record and who last changed it, with what counts as a change in sign-in.md.

Alex Rivera adds everything at 2:32 PM. Someone else then does something at 3 PM.
"""

import pytest
from sqlalchemy import select

from backend.tables import activities, people

ALEX, JORDAN, SAM = "made-up-alex", "made-up-jordan", "made-up-sam"
ADDED, LATER = "2026-12-18T19:32:00.000Z", "2026-12-18T20:00:00.000Z"
UNCHANGED = ("Alex Rivera", ADDED, "Alex Rivera")


@pytest.fixture
def later(api, set_clock):
    """Signs in as someone else, half an hour after everything was added."""

    def sign_in_as(user_id: str) -> None:
        set_clock(2026, 12, 18, 15, 0)
        api.sign_in_as(user_id)

    return sign_in_as


def who(api, kind: str, record: dict) -> tuple:
    """Who added it, and when it was last changed and by whom."""
    now = api.read(f"{kind}/{record['id']}")
    return (now["created_by_name"], now["updated_at"], now["updated_by_name"])


def activity_who(api, activity: dict) -> tuple:
    """Who last changed an activity is kept, but isn't shown, so this reads the database."""
    with api.app.state.database.read() as connection:
        changed = connection.execute(
            select(activities.c.updated_at, people.c.name)
            .join(people, activities.c.updated_by == people.c.id)
            .where(activities.c.id == activity["id"])
        ).one()
    return tuple(changed)


@pytest.fixture
def records(api):
    harbor = api.add("organizations", name="Harbor Foods")
    priya = api.add("contacts", name="Priya Shah", status="qualified")
    deal = api.add("deals", name="Scanners", value=1000, contact_id=priya["id"])
    api.add("deals", name="Labels", value=1)
    follow_up = {"type": "call", "description": "Asked", "follow_up_date": "2026-12-21"}
    activity = api.add("activities", **follow_up, deal_id=deal["id"])
    return {"organizations": harbor, "contacts": priya, "deals": deal, "activity": activity}


def test_a_new_record_was_last_changed_by_whoever_added_it(api, records):
    for kind in ("organizations", "contacts", "deals"):
        assert who(api, kind, records[kind]) == UNCHANGED
    assert records["activity"]["by"] == "Alex Rivera"
    assert activity_who(api, records["activity"]) == (ADDED, "Alex Rivera")


class TestCounts:
    @pytest.mark.parametrize(
        ("kind", "change"),
        [
            ("organizations", {"industry": "Wholesale"}),
            ("contacts", {"job_title": "Buyer"}),
            ("deals", {"value": 2000}),
            ("deals", {"stage": "Proposal"}),
        ],
    )
    def test_saving_its_form_with_something_changed(self, api, records, later, kind, change):
        later(JORDAN)
        api.change(f"{kind}/{records[kind]['id']}", **change)
        assert who(api, kind, records[kind]) == ("Alex Rivera", LATER, "Jordan Lee")

    def test_saving_an_activity_with_something_changed(self, api, records, later):
        later(JORDAN)
        api.change(f"activities/{records['activity']['id']}", description="Asked twice")
        assert activity_who(api, records["activity"]) == (LATER, "Jordan Lee")

    def test_moving_a_deal_to_another_stage_and_undoing_it(self, api, records, later, set_clock):
        later(JORDAN)
        moved = api.move(records["deals"], "Lost")
        assert who(api, "deals", records["deals"]) == ("Alex Rivera", LATER, "Jordan Lee")
        (entry, _) = api.read(f"deals/{records['deals']['id']}/timeline")
        assert (entry["kind"], entry["by"]) == ("stage_change", "Jordan Lee")

        set_clock(2026, 12, 18, 15, 5)
        api.sign_in_as(SAM)
        api.post(f"/api/stage-changes/{moved['stage_change_id']}/undo")
        undone = who(api, "deals", records["deals"])
        assert undone == ("Alex Rivera", "2026-12-18T20:05:00.000Z", "Sam Whitfield")

    def test_a_contact_made_a_customer_by_a_win_is_credited_to_whoever_moved_it(
        self, api, records, later, set_clock
    ):
        later(JORDAN)
        moved = api.move(records["deals"], "Won")
        assert who(api, "contacts", records["contacts"]) == ("Alex Rivera", LATER, "Jordan Lee")

        set_clock(2026, 12, 18, 15, 5)
        api.sign_in_as(SAM)
        api.post(f"/api/stage-changes/{moved['stage_change_id']}/undo")
        put_back = api.read(f"contacts/{records['contacts']['id']}")
        assert (put_back["status"], put_back["updated_by_name"]) == ("qualified", "Sam Whitfield")

    def test_a_deal_won_in_the_form_credits_the_contact_too(self, api, records, later):
        later(JORDAN)
        api.change(f"deals/{records['deals']['id']}", stage="Won")
        assert who(api, "contacts", records["contacts"]) == ("Alex Rivera", LATER, "Jordan Lee")

    @pytest.mark.parametrize("done", [True, False])
    def test_marking_a_follow_up_done_or_not_done_again(self, api, records, later, done):
        address = f"activities/{records['activity']['id']}"
        if not done:
            api.change(address, done=True)
        later(JORDAN)
        api.change(address, done=done)
        assert activity_who(api, records["activity"]) == (LATER, "Jordan Lee")


class TestDoesNotCount:
    @pytest.mark.parametrize(
        ("kind", "same"),
        [
            ("organizations", {"name": "Harbor Foods", "website": None}),
            ("contacts", {"name": " Priya Shah ", "status": "qualified"}),
            ("deals", {"name": "Scanners", "value": 1000, "stage": "New", "probability": 10}),
        ],
    )
    def test_saving_its_form_with_nothing_changed(self, api, records, later, kind, same):
        later(JORDAN)
        api.change(f"{kind}/{records[kind]['id']}", **same)
        assert who(api, kind, records[kind]) == UNCHANGED

    def test_saving_an_activity_with_nothing_changed(self, api, records, later):
        later(JORDAN)
        activity = records["activity"]
        api.change(f"activities/{activity['id']}", description="Asked", done=False)
        assert activity_who(api, activity) == (ADDED, "Alex Rivera")

    def test_a_card_changing_places_within_its_column(self, api, records, later):
        later(JORDAN)
        moved = api.move(records["deals"], "New", 1)
        assert moved["stage_change_id"] is None
        assert who(api, "deals", records["deals"]) == UNCHANGED

    def test_logging_an_activity_on_it(self, api, records, later):
        later(JORDAN)
        api.add("activities", type="note", description="Met", contact_id=records["contacts"]["id"])
        api.add("activities", type="note", description="Met", deal_id=records["deals"]["id"])
        assert who(api, "contacts", records["contacts"]) == UNCHANGED
        assert who(api, "deals", records["deals"]) == UNCHANGED

    def test_losing_a_link_because_the_record_was_deleted(self, api, records, later):
        harbor = records["organizations"]
        api.change(f"contacts/{records['contacts']['id']}", organization_id=harbor["id"])
        api.change(f"deals/{records['deals']['id']}", organization_id=harbor["id"])
        later(JORDAN)
        api.delete(f"/api/organizations/{harbor['id']}")
        assert who(api, "contacts", records["contacts"]) == UNCHANGED
        assert who(api, "deals", records["deals"]) == UNCHANGED


@pytest.mark.parametrize("field", ["created_by", "updated_by", "created_by_name", "user_id"])
def test_a_request_that_says_who_its_from_is_refused(api, records, field):
    response = api.post("/api/organizations", json={"name": "Harbor", field: 2})
    assert response.status_code == 422
    deal = records["deals"]
    response = api.patch(f"/api/deals/{deal['id']}", json={"name": "Scanners", field: 2})
    assert response.status_code == 422
    assert who(api, "deals", deal) == UNCHANGED
