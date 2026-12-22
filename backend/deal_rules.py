"""What happens to a deal when its stage or its place on the board changes.

The board, the deal form and the deal's page all come through here, so the rules are in one place:

- A new stage brings its usual probability (D1). Won and Lost are always 100% and 0%.
- Won and Lost set the close date to today (D2), and it can't be in the future.
- Won makes the main contact a customer (D3).
- Every change of stage adds an entry to the timeline.

Each change is credited to the person who made it, including a contact made a customer by a win.
"""

from collections.abc import Mapping
from typing import NamedTuple

from sqlalchemy import Connection, bindparam, delete, func, or_, select, update

from backend import clock
from backend.errors import ApiError, out_of_date, wrong
from backend.records import add_row, added_by, changed_by, find, what_changed
from backend.stages import CLOSED_STAGES, USUAL_PROBABILITY
from backend.tables import contacts, deals, stage_changes

TOP = 0


class Moved(NamedTuple):
    stage_change_id: int | None = None
    new_customer: str | None = None


def add(connection: Connection, values: dict, person: int) -> int:
    """Adds a deal at the top of its column, and returns its id."""
    now = clock.stamp(clock.now())
    stage = values.get("stage", "New")
    deal = values | effects_of(stage, values, now)
    deal |= {"stage": stage, "position": TOP} | added_by(person)
    check_close_date(deal, now)
    id = add_row(connection, deals, deal)
    place(connection, id, stage, TOP)
    if stage == "Won":
        make_customer(connection, deal.get("contact_id"), person)
    return id


def change(connection: Connection, deal: dict, changes: dict, person: int) -> None:
    """An edit made in the form. A new stage puts the deal at the top of its column."""
    now = clock.stamp(clock.now())
    stage = changes.get("stage", deal["stage"])
    if stage != deal["stage"]:
        changes = changes | effects_of(stage, changes, now)
    elif stage in CLOSED_STAGES:
        changes = changes | {"probability": USUAL_PROBABILITY[stage]}
    changed = deal | changes
    check_close_date(changed, now)
    if changes := what_changed(deal, changes):
        changes |= changed_by(person)
        connection.execute(update(deals).where(deals.c.id == deal["id"]).values(changes))
    if stage != deal["stage"]:
        change_column(connection, changed, deal["stage"], TOP, now, person)


def move(connection: Connection, deal: dict, stage: str, position: int, person: int) -> Moved:
    """A card dropped on the board. One that stays in its column isn't a change to the deal."""
    if stage == deal["stage"]:
        place(connection, deal["id"], stage, position)
        return Moved()

    now = clock.stamp(clock.now())
    before = replaced_by_closing(connection, deal) if stage in CLOSED_STAGES else None
    changes = {"stage": stage} | effects_of(stage, {}, now)
    credited = changes | changed_by(person)
    connection.execute(update(deals).where(deals.c.id == deal["id"]).values(credited))
    return change_column(connection, deal | changes, deal["stage"], position, now, person, before)


def undo(connection: Connection, stage_change_id: int, person: int) -> int:
    """Puts back what a move to Won or Lost replaced, unless the deal has changed since.

    Returns the deal's id. Edits that have nothing to do with the move are kept.
    """
    this_move = stage_changes.c.id == stage_change_id
    moved = connection.execute(select(stage_changes).where(this_move)).mappings().one_or_none()
    if moved is None:
        raise out_of_date("This move has already been undone, or the deal has been deleted.")
    before = moved["before"]
    if before is None:
        raise out_of_date("Only a move to Won or Lost on the board can be undone.")

    deal = find(connection, deals, moved["deal_id"])
    latest = select(func.max(stage_changes.c.id)).where(stage_changes.c.deal_id == deal["id"])
    if connection.scalar(latest) != stage_change_id:
        raise changed_since("stage")
    if deal["close_date"] != clock.team_day(moved["changed_at"]):
        raise changed_since("close date")
    if deal["contact_id"] != before["contact_id"]:
        raise changed_since("main contact")

    restored = {
        "stage": moved["from_stage"],
        "probability": before["probability"],
        "close_date": before["close_date"],
    } | changed_by(person)
    connection.execute(update(deals).where(deals.c.id == deal["id"]).values(restored))
    place(connection, deal["id"], moved["from_stage"], before["position"])
    renumber(connection, moved["to_stage"])
    if moved["to_stage"] == "Won" and before["contact_status"] not in (None, "customer"):
        restore_status(connection, moved, person)
    connection.execute(delete(stage_changes).where(this_move))
    return deal["id"]


def restore_status(connection: Connection, moved: Mapping, person: int) -> None:
    """Puts the main contact's status back, unless another deal has been won with them since.

    That deal keeps them a customer. If its own move can be undone, the status is passed on to it,
    so undoing both puts it back.
    """
    before = moved["before"]
    latest = func.max(stage_changes.c.id)
    next_win = connection.execute(
        select(latest)
        .select_from(deals.outerjoin(stage_changes))
        .where(deals.c.contact_id == before["contact_id"], deals.c.stage == "Won")
        .group_by(deals.c.id)
        # A deal added straight into Won has no stage change. SQLite puts its blank first, and
        # Postgres would put it last.
        .having(or_(latest > moved["id"], deals.c.created_at > moved["changed_at"]))
        .order_by(latest.asc().nulls_first())
    ).first()
    if next_win is None:
        # A status changed by hand since the move is left alone.
        connection.execute(
            update(contacts)
            .where(contacts.c.id == before["contact_id"], contacts.c.status == "customer")
            .values({"status": before["contact_status"]} | changed_by(person))
        )
        return

    its_move = stage_changes.c.id == next_win[0]
    its_before = connection.scalar(select(stage_changes.c.before).where(its_move))
    if its_before and its_before["contact_status"] == "customer":
        passed_on = its_before | {"contact_status": before["contact_status"]}
        connection.execute(update(stage_changes).where(its_move).values(before=passed_on))


def changed_since(what: str) -> ApiError:
    return out_of_date(f"The deal's {what} has changed since the move, so it can't be undone.")


def replaced_by_closing(connection: Connection, deal: dict) -> dict:
    """What a move to Won or Lost is about to replace, kept for Undo."""
    contact_id = deal["contact_id"]
    contact = find(connection, contacts, contact_id) if contact_id is not None else None
    return {
        "position": deal["position"],
        "probability": deal["probability"],
        "close_date": deal["close_date"],
        "contact_id": contact_id,
        "contact_status": contact and contact["status"],
    }


def effects_of(stage: str, given: dict, now: str) -> dict:
    """What arriving at a stage sets. A value that was given is kept, where the stage allows it."""
    if stage not in CLOSED_STAGES:
        return {"probability": given.get("probability", USUAL_PROBABILITY[stage])}
    return {
        "probability": USUAL_PROBABILITY[stage],
        "close_date": given.get("close_date", clock.team_day(now)),
    }


def check_close_date(deal: dict, now: str) -> None:
    if deal["stage"] not in CLOSED_STAGES:
        return
    if deal["close_date"] is None:
        raise wrong({"close_date": "Enter the date the deal closed."})
    if deal["close_date"] > clock.team_day(now):
        raise wrong({"close_date": "A won or lost deal can't close in the future."})


def change_column(
    connection: Connection,
    deal: dict,
    from_stage: str,
    position: int,
    now: str,
    person: int,
    before: dict | None = None,
) -> Moved:
    """Everything a change of stage does besides the deal's own fields."""
    place(connection, deal["id"], deal["stage"], position)
    renumber(connection, from_stage)
    entry = {
        "deal_id": deal["id"],
        "from_stage": from_stage,
        "to_stage": deal["stage"],
        "changed_at": now,
        "changed_by": person,
        "before": before,
    }
    stage_change_id = add_row(connection, stage_changes, entry)
    won = deal["stage"] == "Won"
    return Moved(
        stage_change_id=stage_change_id,
        new_customer=make_customer(connection, deal["contact_id"], person) if won else None,
    )


def make_customer(connection: Connection, contact_id: int | None, person: int) -> str | None:
    """Returns the contact's name, if this is what made them a customer."""
    if contact_id is None:
        return None
    contact = find(connection, contacts, contact_id)
    if contact["status"] == "customer":
        return None
    made = {"status": "customer"} | changed_by(person)
    connection.execute(update(contacts).where(contacts.c.id == contact_id).values(made))
    return contact["name"]


def place(connection: Connection, deal_id: int, stage: str, position: int) -> None:
    """Puts a card in its place in a column, counted after it's taken out of its old one.

    A place past the end means the end.
    """
    order = [id for id in column(connection, stage) if id != deal_id]
    order.insert(position, deal_id)
    number(connection, order)


def renumber(connection: Connection, stage: str) -> None:
    """Closes the gap a card leaves behind."""
    number(connection, column(connection, stage))


def column(connection: Connection, stage: str) -> list[int]:
    """The ids of the deals at a stage, from the top."""
    order = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return list(connection.scalars(order))


def number(connection: Connection, order: list[int]) -> None:
    if order:
        connection.execute(
            update(deals)
            .where(deals.c.id == bindparam("deal"))
            .values(position=bindparam("place")),
            [{"deal": id, "place": place} for place, id in enumerate(order)],
        )
