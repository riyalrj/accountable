from datetime import date

import pytest

from accountable import rules

TODAY = date(2026, 11, 29)


def deal(stage: str = "proposal", probability: int | None = None, close_date: date = date(2026, 12, 20)) -> dict:
    return {
        "stage": stage,
        "probability": rules.usual_probability(stage) if probability is None else probability,
        "close_date": close_date,
    }


@pytest.mark.parametrize(
    ("stage", "probability"),
    [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75), ("won", 100), ("lost", 0)],
)
def test_each_stage_has_its_usual_probability(stage, probability):
    assert rules.usual_probability(stage) == probability


def test_a_stage_change_sets_the_new_stage_probability():
    edit = rules.edit_deal(deal("proposal", probability=60), {"stage": "negotiation"}, TODAY)
    assert edit.fields["probability"] == 75


def test_a_probability_set_in_the_same_edit_is_kept():
    edit = rules.edit_deal(deal("proposal"), {"stage": "negotiation", "probability": 40}, TODAY)
    assert edit.fields["probability"] == 40


def test_a_probability_changed_without_a_stage_change_is_kept():
    edit = rules.edit_deal(deal("proposal"), {"probability": 65}, TODAY)
    assert edit.fields == {"probability": 65}
    assert edit.stage_change is None


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_moving_to_won_or_lost_sets_the_close_date_to_today(stage):
    edit = rules.edit_deal(deal("negotiation"), {"stage": stage}, TODAY)
    assert edit.fields["close_date"] == TODAY


def test_a_close_date_set_in_the_same_edit_is_kept():
    edit = rules.edit_deal(deal("negotiation"), {"stage": "won", "close_date": date(2026, 11, 20)}, TODAY)
    assert edit.fields["close_date"] == date(2026, 11, 20)


def test_moving_to_an_open_stage_leaves_the_close_date():
    edit = rules.edit_deal(deal("new"), {"stage": "qualified"}, TODAY)
    assert "close_date" not in edit.fields


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_moving_back_to_an_open_stage(closed):
    edit = rules.edit_deal(
        deal(closed, close_date=date(2026, 10, 1)), {"stage": "proposal"}, TODAY, contact_status="customer"
    )
    assert edit.fields["probability"] == 50
    assert "close_date" not in edit.fields
    assert edit.contact_becomes_customer is False


@pytest.mark.parametrize("status", ["lead", "qualified"])
def test_winning_makes_a_lead_or_qualified_contact_a_customer(status):
    edit = rules.edit_deal(deal("negotiation"), {"stage": "won"}, TODAY, contact_status=status)
    assert edit.contact_becomes_customer is True


def test_winning_leaves_a_customer_alone():
    edit = rules.edit_deal(deal("negotiation"), {"stage": "won"}, TODAY, contact_status="customer")
    assert edit.contact_becomes_customer is False


def test_winning_works_with_no_main_contact():
    edit = rules.edit_deal(deal("negotiation"), {"stage": "won"}, TODAY, contact_status=None)
    assert edit.contact_becomes_customer is False
    assert edit.stage_change == ("negotiation", "won")


def test_losing_changes_no_contact():
    edit = rules.edit_deal(deal("negotiation"), {"stage": "lost"}, TODAY, contact_status="lead")
    assert edit.contact_becomes_customer is False


def test_a_new_deal_defaults_to_new_ten_percent_and_thirty_days():
    edit = rules.edit_deal(None, {"name": "Renewal"}, TODAY)
    assert edit.fields["stage"] == "new"
    assert edit.fields["probability"] == 10
    assert edit.fields["close_date"] == date(2026, 12, 29)
    assert edit.stage_change == (None, "new")


def test_a_new_deal_at_a_stage_takes_its_probability():
    edit = rules.edit_deal(None, {"stage": "negotiation"}, TODAY)
    assert edit.fields["probability"] == 75


def test_late_means_open_with_a_close_date_before_today():
    assert rules.is_late("proposal", date(2026, 11, 28), TODAY) is True
    assert rules.is_late("proposal", TODAY, TODAY) is False
    assert rules.is_late("won", date(2026, 1, 1), TODAY) is False
    assert rules.is_late("lost", date(2026, 1, 1), TODAY) is False


def test_stage_change_entries():
    assert rules.stage_change_text("proposal", "negotiation") == "Moved from Proposal to Negotiation"
    assert rules.stage_change_text(None, "qualified") == "Created at Qualified"
    assert rules.edit_deal(None, {"stage": "qualified"}, TODAY).stage_change == (None, "qualified")
    assert rules.edit_deal(deal("proposal"), {"stage": "negotiation"}, TODAY).stage_change == (
        "proposal",
        "negotiation",
    )
    assert rules.edit_deal(deal("proposal"), {"stage": "proposal", "value": 5}, TODAY).stage_change is None
    assert rules.edit_deal(deal("proposal"), {"name": "Other"}, TODAY).stage_change is None


def test_the_main_contact_check():
    keep = rules.main_contact_after_edit(
        organization_id=1, contact_id=5, contact_organization_id=1, contact_set_by_hand=True
    )
    assert keep == 5
    cleared = rules.main_contact_after_edit(
        organization_id=2, contact_id=5, contact_organization_id=1, contact_set_by_hand=False
    )
    assert cleared is None
    with pytest.raises(rules.MainContactError):
        rules.main_contact_after_edit(
            organization_id=2, contact_id=5, contact_organization_id=1, contact_set_by_hand=True
        )


def test_a_contact_leaves_deals_only_when_their_organization_changes():
    assert rules.contact_leaves_old_deals(1, 2) is True
    assert rules.contact_leaves_old_deals(1, None) is True
    assert rules.contact_leaves_old_deals(1, 1) is False
    assert rules.contact_leaves_old_deals(None, 3) is False


def test_the_top_of_a_column():
    assert rules.top_position([]) == 0
    assert rules.top_position([0, 1, 2]) == -1
    assert rules.top_position([-3, 4]) == -4
