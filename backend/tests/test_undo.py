"""B8: undoing a move to Won or Lost."""

from itertools import permutations

import pytest

CLOSES = "2027-03-01"


@pytest.fixture
def contact(api):
    return api.add("contacts", name="Priya Shah", status="qualified")


@pytest.fixture
def deal(api, contact):
    """The middle one of three cards in Proposal, with a probability set by hand."""
    proposal = {"value": 1000, "stage": "Proposal", "close_date": CLOSES}
    api.add("deals", name="Below", **proposal)
    links = {"contact_id": contact["id"]}
    deal = api.add("deals", name="Scanners", **proposal, probability=65, **links)
    api.add("deals", name="Above", **proposal)
    return deal


def undo(api, moved, expected=200):
    response = api.post(f"/api/stage-changes/{moved['stage_change_id']}/undo")
    assert response.status_code == expected, response.json()
    return response.json()


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_everything_goes_back_to_how_it_was(api, deal, stage):
    api.add("deals", name="Already there", value=1, stage=stage)
    before = api.read("deals"), api.read("contacts"), api.read("dashboard")
    moved = api.move(deal, stage, 1)
    assert api.read("dashboard") != before[2]

    restored = undo(api, moved)
    assert (restored["stage"], restored["position"]) == ("Proposal", 1)
    assert (restored["probability"], restored["close_date"]) == (65, CLOSES)
    assert (api.read("deals"), api.read("contacts"), api.read("dashboard")) == before
    assert api.column("Proposal") == ["Above", "Scanners", "Below"]
    assert api.column(stage) == ["Already there"]


def test_a_deal_with_no_close_date_or_contact_can_be_undone(api):
    deal = api.add("deals", name="A", value=1)
    restored = undo(api, api.move(deal, "Won"))
    assert (restored["stage"], restored["close_date"]) == ("New", None)


def test_a_move_from_lost_to_won_goes_back_to_lost(api, deal, contact):
    api.move(deal, "Lost")
    restored = undo(api, api.move(deal, "Won"))
    assert (restored["stage"], restored["probability"]) == ("Lost", 0)
    assert api.read(f"contacts/{contact['id']}")["status"] == "qualified"


class TestRefused:
    def refused(self, api, moved, why):
        before = api.read("deals"), api.read("contacts")
        assert why in undo(api, moved, expected=409)["message"]
        assert (api.read("deals"), api.read("contacts")) == before

    def test_if_the_stage_has_changed_since(self, api, deal):
        moved = api.move(deal, "Won")
        api.move(deal, "Negotiation")
        self.refused(api, moved, "stage has changed")

    def test_if_the_deal_has_left_and_come_back(self, api, deal):
        moved = api.move(deal, "Won")
        api.move(deal, "Negotiation")
        api.move(deal, "Won")
        self.refused(api, moved, "stage has changed")

    def test_if_the_close_date_has_changed_since(self, api, deal):
        moved = api.move(deal, "Won")
        api.change(f"deals/{deal['id']}", close_date="2026-12-10")
        self.refused(api, moved, "close date has changed")

    def test_if_the_main_contact_has_changed_since(self, api, deal):
        moved = api.move(deal, "Won")
        api.change(f"deals/{deal['id']}", contact_id=None)
        self.refused(api, moved, "main contact has changed")

    def test_if_it_was_already_undone(self, api, deal):
        moved = api.move(deal, "Won")
        undo(api, moved)
        self.refused(api, moved, "already been undone")

    def test_if_the_deal_is_gone(self, api, deal):
        moved = api.move(deal, "Won")
        api.delete(f"/api/deals/{deal['id']}")
        self.refused(api, moved, "deleted")

    def test_if_it_was_to_an_open_stage(self, api, deal):
        self.refused(api, api.move(deal, "Negotiation"), "Only a move to Won or Lost")


def test_other_edits_made_since_are_kept(api, deal):
    moved = api.move(deal, "Won")
    api.change(f"deals/{deal['id']}", name="More scanners", value=2000)
    restored = undo(api, moved)
    assert (restored["name"], restored["value"]) == ("More scanners", 2000)
    assert (restored["stage"], restored["probability"]) == ("Proposal", 65)


def test_a_status_changed_by_hand_since_is_left_alone(api, deal, contact):
    moved = api.move(deal, "Won")
    api.change(f"contacts/{contact['id']}", status="lead")
    undo(api, moved)
    assert api.read(f"contacts/{contact['id']}")["status"] == "lead"


def test_someone_who_was_already_a_customer_still_is(api, deal, contact):
    api.change(f"contacts/{contact['id']}", status="customer")
    undo(api, api.move(deal, "Won"))
    assert api.read(f"contacts/{contact['id']}")["status"] == "customer"


def test_undoing_lost_leaves_a_contact_who_became_a_customer_alone(api, deal, contact):
    moved = api.move(deal, "Lost")
    api.change(f"contacts/{contact['id']}", status="customer")
    undo(api, moved)
    assert api.read(f"contacts/{contact['id']}")["status"] == "customer"


class TestAnotherDealWonWithThem:
    """They're a customer for as long as one of the wins that made them one still stands."""

    @pytest.fixture
    def status(self, api, contact):
        return lambda: api.read(f"contacts/{contact['id']}")["status"]

    @pytest.fixture
    def add_deal(self, api, contact):
        def add(name, **values):
            return api.add("deals", name=name, value=1, contact_id=contact["id"], **values)

        return add

    @pytest.mark.parametrize("order", list(permutations(range(3))))
    def test_the_status_goes_back_with_the_last_win_undone(self, api, add_deal, status, order):
        moves = [api.move(add_deal(name), "Won") for name in "ABC"]
        for place in order:
            assert status() == "customer"
            undo(api, moves[place])
        assert status() == "qualified"

    def test_a_win_that_has_been_taken_back_since_does_not_count(self, api, deal, add_deal, status):
        moved = api.move(deal, "Won")
        other = add_deal("Labels")
        api.move(other, "Won")
        api.move(other, "Negotiation")
        undo(api, moved)
        assert status() == "qualified"

    def test_a_deal_won_in_the_form_counts(self, api, deal, add_deal, status):
        other = add_deal("Labels")
        moved = api.move(deal, "Won")
        api.change(f"deals/{other['id']}", stage="Won")
        undo(api, moved)
        assert status() == "customer"

    def test_a_deal_added_straight_into_won_counts(self, api, deal, add_deal, status, set_clock):
        moved = api.move(deal, "Won")
        set_clock(2026, 12, 18, 14, 33)
        add_deal("Labels", stage="Won")
        undo(api, moved)
        assert status() == "customer"

    def test_undoing_two_wins_after_a_deal_was_added_straight_into_won(
        self, api, add_deal, status, set_clock
    ):
        """It has no stage change, so its place in the order is blank. SQLite put the blank
        first and Postgres last, which put the contact back to qualified there."""
        first, second = (api.move(add_deal(name), "Won") for name in "AB")
        set_clock(2026, 12, 18, 14, 33)
        add_deal("C", stage="Won")
        undo(api, first)
        undo(api, second)
        assert status() == "customer"

    def test_an_earlier_win_does_not(self, api, contact, deal, add_deal, status, set_clock):
        add_deal("Labels", stage="Won")
        api.move(add_deal("Signs"), "Won")
        set_clock(2026, 12, 18, 14, 33)
        api.change(f"contacts/{contact['id']}", status="qualified")
        undo(api, api.move(deal, "Won"))
        assert status() == "qualified"

    def test_a_status_set_by_hand_between_two_wins_comes_back(
        self, api, contact, deal, add_deal, status
    ):
        first = api.move(deal, "Won")
        api.change(f"contacts/{contact['id']}", status="lead")
        second = api.move(add_deal("Labels"), "Won")
        undo(api, first)
        assert status() == "customer"
        undo(api, second)
        assert status() == "lead"
