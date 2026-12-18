"""D1 to D3 in docs/spec.md, wherever the change of stage is made."""

import pytest

from backend.stages import USUAL_PROBABILITY

TODAY = "2026-12-18"
LATER = "2027-03-01"


@pytest.fixture
def contact(api):
    return api.add("contacts", name="Priya Shah", status="qualified")


@pytest.fixture
def deal(api, contact):
    links = {"contact_id": contact["id"]}
    return api.add("deals", name="Scanners", value=46000, close_date=LATER, **links)


def edit(api, deal, stage):
    return api.change(f"deals/{deal['id']}", stage=stage)


def drop(api, deal, stage):
    return api.move(deal, stage)["deal"]


def stage_changes(api, deal):
    timeline = api.read(f"deals/{deal['id']}/timeline")
    return [(e["from_stage"], e["to_stage"]) for e in timeline if e["kind"] == "stage_change"]


everywhere = pytest.mark.parametrize("change_stage", [edit, drop], ids=["form", "board"])


class TestAdding:
    @pytest.mark.parametrize(("stage", "probability"), USUAL_PROBABILITY.items())
    def test_a_new_deal_gets_its_stages_usual_probability(self, api, stage, probability):
        deal = api.add("deals", name="A", value=1, stage=stage)
        assert deal["probability"] == probability
        assert stage_changes(api, deal) == []

    def test_a_new_deal_starts_at_new(self, api):
        deal = api.add("deals", name="A", value=1)
        assert (deal["stage"], deal["close_date"]) == ("New", None)

    def test_a_probability_given_by_hand_is_kept(self, api):
        assert api.add("deals", name="A", value=1, probability=35)["probability"] == 35

    @pytest.mark.parametrize(("stage", "probability"), [("Won", 100), ("Lost", 0)])
    def test_closed_deals_have_a_fixed_probability_and_close_today(self, api, stage, probability):
        deal = api.add("deals", name="A", value=1, stage=stage, probability=40)
        assert (deal["probability"], deal["close_date"]) == (probability, TODAY)

    def test_a_deal_added_as_won_can_have_an_earlier_date(self, api, contact):
        values = {"stage": "Won", "close_date": "2026-11-02", "contact_id": contact["id"]}
        assert api.add("deals", name="A", value=1, **values)["close_date"] == "2026-11-02"
        assert api.read(f"contacts/{contact['id']}")["status"] == "customer"


class TestChangingStage:
    @everywhere
    @pytest.mark.parametrize("stage", ["Qualified", "Proposal", "Negotiation"])
    def test_an_open_stage_changes_the_probability_and_nothing_else(
        self, api, deal, contact, change_stage, stage
    ):
        api.change(f"deals/{deal['id']}", probability=33)
        changed = change_stage(api, deal, stage)
        assert changed["probability"] == USUAL_PROBABILITY[stage]
        assert changed["close_date"] == LATER
        assert api.read(f"contacts/{contact['id']}")["status"] == "qualified"

    @everywhere
    def test_won_closes_the_deal_today_and_makes_the_contact_a_customer(
        self, api, deal, contact, change_stage
    ):
        won = change_stage(api, deal, "Won")
        assert (won["probability"], won["close_date"]) == (100, TODAY)
        assert api.read(f"contacts/{contact['id']}")["status"] == "customer"

    @everywhere
    def test_lost_closes_the_deal_today_and_leaves_the_contact_alone(
        self, api, deal, contact, change_stage
    ):
        lost = change_stage(api, deal, "Lost")
        assert (lost["probability"], lost["close_date"]) == (0, TODAY)
        assert api.read(f"contacts/{contact['id']}")["status"] == "qualified"

    @everywhere
    def test_moving_out_of_won_keeps_the_date_and_the_contacts_status(
        self, api, deal, contact, change_stage
    ):
        change_stage(api, deal, "Won")
        reopened = change_stage(api, deal, "Negotiation")
        assert (reopened["probability"], reopened["close_date"]) == (75, TODAY)
        assert api.read(f"contacts/{contact['id']}")["status"] == "customer"

    @everywhere
    def test_every_change_adds_one_entry(self, api, deal, change_stage):
        for stage in ("Proposal", "Qualified", "Won"):
            change_stage(api, deal, stage)
        assert stage_changes(api, deal) == [
            ("Qualified", "Won"),
            ("Proposal", "Qualified"),
            ("New", "Proposal"),
        ]

    @everywhere
    def test_a_deal_with_no_main_contact_can_be_won(self, api, change_stage):
        deal = api.add("deals", name="A", value=1)
        assert change_stage(api, deal, "Won")["stage"] == "Won"


class TestEditing:
    def test_a_probability_set_by_hand_stays_until_the_stage_changes(self, api, deal):
        address = f"deals/{deal['id']}"
        api.change(address, probability=15)
        api.change(address, value=47000, stage="New")
        api.move(deal, "New", 0)
        assert api.read(address)["probability"] == 15
        assert api.change(address, stage="Proposal")["probability"] == 50

    def test_values_sent_with_a_new_stage_are_kept(self, api, deal):
        values = {"stage": "Proposal", "probability": 60, "close_date": "2027-02-01"}
        assert values.items() <= api.change(f"deals/{deal['id']}", **values).items()
        values = {"stage": "Won", "close_date": "2026-12-10"}
        assert values.items() <= api.change(f"deals/{deal['id']}", **values).items()

    def test_closed_deals_keep_their_fixed_probability(self, api, deal):
        address = f"deals/{deal['id']}"
        assert api.change(address, stage="Won", probability=80)["probability"] == 100
        assert api.change(address, probability=80)["probability"] == 100
        assert api.change(address, stage="Lost", probability=80)["probability"] == 0

    @pytest.mark.parametrize(
        ("close_date", "message"),
        [
            (None, "Enter the date the deal closed."),
            ("2026-12-19", "A won or lost deal can't close in the future."),
        ],
    )
    @pytest.mark.parametrize("stage", ["Won", "Lost"])
    def test_closed_deals_need_a_date_that_has_come(self, api, deal, stage, close_date, message):
        address = f"/api/deals/{deal['id']}"
        values = {"stage": stage, "close_date": close_date}
        response = api.patch(address, json=values)
        assert response.status_code == 422
        assert response.json()["fields"] == {"close_date": message}
        assert api.read(f"deals/{deal['id']}")["stage"] == "New"
        assert stage_changes(api, deal) == []

        api.move(deal, stage)
        assert api.patch(address, json={"close_date": close_date}).status_code == 422
        new = {"name": "A", "value": 1} | values
        assert api.post("/api/deals", json=new).status_code == 422

    def test_other_edits_add_no_entry(self, api, deal):
        edits = {"name": "B", "value": 2, "probability": 5, "close_date": TODAY, "contact_id": None}
        for field, value in edits.items():
            api.change(f"deals/{deal['id']}", **{field: value})
        api.change(f"deals/{deal['id']}", stage="New")
        assert stage_changes(api, deal) == []

    def test_a_new_main_contact_on_a_won_deal_keeps_their_status(self, api, deal):
        api.move(deal, "Won")
        other = api.add("contacts", name="Leo Fontaine")
        api.change(f"deals/{deal['id']}", contact_id=other["id"])
        assert api.read(f"contacts/{other['id']}")["status"] == "lead"


def test_the_answer_to_a_move_names_a_new_customer_once(api, deal, contact):
    assert api.move(deal, "Won")["new_customer"] == "Priya Shah"
    second = api.add("deals", name="More scanners", value=1, contact_id=contact["id"])
    assert api.move(second, "Won")["new_customer"] is None


def test_the_day_is_the_computers_own_even_just_after_midnight(api, deal, set_clock):
    set_clock(2027, 1, 1, 0, 1)
    assert api.move(deal, "Won")["deal"]["close_date"] == "2027-01-01"
    set_clock(2027, 1, 31, 23, 59)
    assert api.move(deal, "Lost")["deal"]["close_date"] == "2027-01-31"
