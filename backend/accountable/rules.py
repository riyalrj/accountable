"""Every business rule lives here, as plain functions that need no database."""

from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any


@dataclass(frozen=True)
class Stage:
    key: str
    name: str
    probability: int
    open: bool


STAGES: tuple[Stage, ...] = (
    Stage("new", "New", 10, True),
    Stage("qualified", "Qualified", 25, True),
    Stage("proposal", "Proposal", 50, True),
    Stage("negotiation", "Negotiation", 75, True),
    Stage("won", "Won", 100, False),
    Stage("lost", "Lost", 0, False),
)
STAGE_BY_KEY = {stage.key: stage for stage in STAGES}
STAGE_KEYS = tuple(stage.key for stage in STAGES)
OPEN_STAGES = tuple(stage.key for stage in STAGES if stage.open)
CLOSED_STAGES = tuple(stage.key for stage in STAGES if not stage.open)
STAGE_ORDER = {key: index for index, key in enumerate(STAGE_KEYS)}

CONTACT_STATUSES = ("lead", "qualified", "customer")
STATUS_ORDER = {key: index for index, key in enumerate(CONTACT_STATUSES)}
ACTIVITY_TYPES = ("note", "call", "email")

NEW_DEAL_STAGE = "new"
NEW_DEAL_CLOSE_DAYS = 30
NEW_CONTACT_STATUS = "lead"
# Won and Lost columns on the board show the deals closed within this many days.
CLOSED_WINDOW_DAYS = 90
FOLLOW_UP_WINDOW_DAYS = 7
TIMELINE_PAGE = 50
RECENT_ACTIVITY_COUNT = 10
DASHBOARD_MONTHS = 12


def stage_name(key: str) -> str:
    return STAGE_BY_KEY[key].name


def usual_probability(stage: str) -> int:
    return STAGE_BY_KEY[stage].probability


def is_open(stage: str) -> bool:
    return STAGE_BY_KEY[stage].open


def is_late(stage: str, close_date: date, today: date) -> bool:
    """Late means open with a close date before today."""
    return is_open(stage) and close_date < today


def new_deal_close_date(today: date) -> date:
    return today + timedelta(days=NEW_DEAL_CLOSE_DAYS)


def stage_change_text(from_stage: str | None, to_stage: str) -> str:
    if from_stage is None:
        return f"Created at {stage_name(to_stage)}"
    return f"Moved from {stage_name(from_stage)} to {stage_name(to_stage)}"


@dataclass
class DealEdit:
    """What a deal edit writes."""

    fields: dict[str, Any] = field(default_factory=dict)
    # (from_stage, to_stage) when the edit adds a stage-change entry. from_stage is None for a new deal.
    stage_change: tuple[str | None, str] | None = None
    # True when the main contact moves from lead or qualified to customer.
    contact_becomes_customer: bool = False


def edit_deal(
    current: dict[str, Any] | None,
    changes: dict[str, Any],
    today: date,
    contact_status: str | None = None,
) -> DealEdit:
    """Works out what a deal edit changes.

    current: the deal as it is (stage, probability, close_date), or None for a new deal.
    changes: only the fields being set in this edit, so a probability or close date
        sent with a stage change counts as set by hand.
    contact_status: the status of the deal's main contact after the edit, or None when there is none.
    """
    fields = dict(changes)
    if current is None:
        stage = changes.get("stage") or NEW_DEAL_STAGE
        fields["stage"] = stage
        if changes.get("probability") is None:
            fields["probability"] = usual_probability(stage)
        if changes.get("close_date") is None:
            fields["close_date"] = today if not is_open(stage) else new_deal_close_date(today)
        return DealEdit(
            fields=fields,
            stage_change=(None, stage),
            contact_becomes_customer=stage == "won" and _can_become_customer(contact_status),
        )

    new_stage = changes.get("stage", current["stage"])
    if new_stage == current["stage"]:
        return DealEdit(fields=fields)

    if "probability" not in changes:
        fields["probability"] = usual_probability(new_stage)
    if "close_date" not in changes and not is_open(new_stage):
        fields["close_date"] = today
    return DealEdit(
        fields=fields,
        stage_change=(current["stage"], new_stage),
        contact_becomes_customer=new_stage == "won" and _can_become_customer(contact_status),
    )


def _can_become_customer(status: str | None) -> bool:
    return status in ("lead", "qualified")


class MainContactError(ValueError):
    """The main contact chosen by hand doesn't work at the deal's organization."""


def main_contact_after_edit(
    *,
    organization_id: int,
    contact_id: int | None,
    contact_organization_id: int | None,
    contact_set_by_hand: bool,
) -> int | None:
    """The deal's main contact after an edit.

    A main contact set by hand must work at the deal's organization. One kept from
    before is cleared when the deal's organization changes and they don't work there.
    """
    if contact_id is None:
        return None
    if contact_organization_id == organization_id:
        return contact_id
    if contact_set_by_hand:
        raise MainContactError("Choose a contact at this deal's organization")
    return None


def contact_leaves_old_deals(old_organization_id: int | None, new_organization_id: int | None) -> bool:
    """Concern 4: a contact whose organization changes or is removed stops being the
    main contact on the deals at their old organization."""
    return old_organization_id is not None and old_organization_id != new_organization_id


def top_position(positions: list[int]) -> int:
    """The position that puts a card at the top of its column. Smaller is higher."""
    return min(positions) - 1 if positions else 0


def expected_dollars(value_times_probability: int) -> int:
    """Expected revenue in whole dollars, from a sum of value times probability.

    Sum first, round once at the end, halves up.
    """
    return (value_times_probability + 50) // 100


def expected_revenue(value: int, probability: int) -> int:
    return expected_dollars(value * probability)


def percent(part: int, whole: int) -> int | None:
    """A whole-number percentage, halves up, or None when there's nothing to divide by."""
    if not whole:
        return None
    return (200 * part + whole) // (2 * whole)


def change_percent(this: int, last: int) -> int | None:
    """The change from last to this, as a whole-number percentage, or None when last is 0."""
    if not last:
        return None
    difference = percent(abs(this - last), last) or 0
    return difference if this >= last else -difference


def due_in_days(follow_up_date: date, today: date) -> int:
    return (follow_up_date - today).days


def month_start(day: date) -> date:
    return day.replace(day=1)


def add_months(first_of_month: date, months: int) -> date:
    index = first_of_month.year * 12 + first_of_month.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def dashboard_months(today: date) -> list[date]:
    """The last 12 months: the current month and the 11 before it, oldest first, as first days."""
    this_month = month_start(today)
    return [add_months(this_month, offset) for offset in range(-(DASHBOARD_MONTHS - 1), 1)]


def closed_window_start(today: date) -> date:
    """The board's Won and Lost columns show deals closed on or after this day."""
    return today - timedelta(days=CLOSED_WINDOW_DAYS)
