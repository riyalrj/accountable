"""Deals: the add and edit rules, moves, the late flag and customer
conversion (spec 3.4, R-DEAL-1 to R-DEAL-7, R-DEL-4)."""

from datetime import date, timedelta
from typing import Any, cast

from sqlalchemy import (
    ColumnElement,
    Connection,
    and_,
    case,
    delete,
    func,
    insert,
    select,
    update,
)

from backend import clock
from backend.db import activities, contacts, deals, organizations, stage_changes, status_changes
from backend.errors import Invalid, NotFound
from backend.listing import check_paging, count, iso_date, iso_utc, order, page, search
from backend.schemas import DealIn, MoveIn
from backend.stages import CLOSED_STAGES, OPEN_STAGES, PROBABILITY, STAGES, expected

# Below this gap between two cards, the column is renumbered 1, 2, 3 first.
MIN_GAP = 1e-6


def deal_select():
    return select(
        deals.c.id,
        deals.c.name,
        deals.c.organization_id,
        organizations.c.name.label("organization_name"),
        deals.c.contact_id,
        contacts.c.name.label("contact_name"),
        deals.c.stage,
        deals.c.value,
        deals.c.probability,
        deals.c.close_date,
        deals.c.position,
    ).select_from(
        deals.outerjoin(organizations, organizations.c.id == deals.c.organization_id).outerjoin(
            contacts, contacts.c.id == deals.c.contact_id
        )
    )


def is_late(stage: str, close_date: date, today: date) -> bool:
    return stage in OPEN_STAGES and close_date < today


def late_condition(today: date) -> ColumnElement:
    return and_(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date < today)


def serialize(row, today: date) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "organization_id": row["organization_id"],
        "organization_name": row["organization_name"],
        "contact_id": row["contact_id"],
        "contact_name": row["contact_name"],
        "stage": row["stage"],
        "value": row["value"],
        "probability": row["probability"],
        "close_date": iso_date(row["close_date"]),
        "position": row["position"],
        "is_late": is_late(row["stage"], row["close_date"], today),
    }


SEARCH_COLUMNS = [deals.c.name, organizations.c.name, contacts.c.name]


def list_deals(
    conn: Connection,
    q: str | None,
    stage: str | None,
    late: bool,
    sort: str,
    direction: str,
    page_number: int,
    size: int,
) -> dict:
    check_paging(page_number, size)
    if stage is not None and stage not in STAGES:
        raise Invalid({"stage": "Choose a stage."})
    today = clock.today()
    stmt = search(deal_select(), SEARCH_COLUMNS, q)
    if stage:
        stmt = stmt.where(deals.c.stage == stage)
    if late:
        stmt = stmt.where(late_condition(today))
    total = count(conn, stmt)
    sortable = {
        "name": (deals.c.name, "text"),
        "organization": (organizations.c.name, "text"),
        "contact": (contacts.c.name, "text"),
        "stage": (deals.c.stage, "stage"),
        "value": (deals.c.value, "number"),
        "probability": (deals.c.probability, "number"),
        "close_date": (deals.c.close_date, "date"),
    }
    stmt = order(stmt, sortable, sort, direction, deals.c.id)
    items = [serialize(row, today) for row in page(conn, stmt, page_number, size)]
    return {"items": items, "total": total}


def list_for(conn: Connection, where: ColumnElement) -> list[dict]:
    """Deals linked to an organization or contact, for their pages."""
    today = clock.today()
    stage_order = case({s: i for i, s in enumerate(STAGES)}, value=deals.c.stage)
    stmt = deal_select().where(where).order_by(stage_order, deals.c.close_date, deals.c.id)
    return [serialize(row, today) for row in conn.execute(stmt).mappings()]


def _row(conn: Connection, deal_id: int):
    row = conn.execute(deal_select().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("deal")
    return row


def get(conn: Connection, deal_id: int) -> dict:
    row = _row(conn, deal_id)
    result = serialize(row, clock.today())
    result["expected"] = expected(row["value"] * row["probability"])
    stamps = conn.execute(select(deals.c.created_at, deals.c.updated_at).where(deals.c.id == deal_id)).one()
    result["created_at"] = iso_utc(stamps.created_at)
    result["updated_at"] = iso_utc(stamps.updated_at)
    return result


def top_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    stmt = select(func.min(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        stmt = stmt.where(deals.c.id != exclude_id)
    lowest = conn.execute(stmt).scalar_one()
    return 1.0 if lowest is None else lowest - 1


def bottom_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    stmt = select(func.max(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        stmt = stmt.where(deals.c.id != exclude_id)
    highest = conn.execute(stmt).scalar_one()
    return 1.0 if highest is None else highest + 1


def record_stage_change(conn: Connection, deal_id: int, from_stage: str, to_stage: str) -> None:
    now = clock.now()
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id,
            from_stage=from_stage,
            to_stage=to_stage,
            changed_at=now,
            created_at=now,
            updated_at=now,
        )
    )


def convert_contact(conn: Connection, contact_id: int | None, deal_id: int, deal_name: str) -> None:
    """R-DEAL-5: a won deal's main contact becomes a customer, once."""
    if contact_id is None:
        return
    status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar_one_or_none()
    if status is None or status == "customer":
        return
    now = clock.now()
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer", updated_at=now))
    conn.execute(
        insert(status_changes).values(
            contact_id=contact_id,
            from_status=status,
            to_status="customer",
            deal_id=deal_id,
            deal_name=deal_name,
            changed_at=now,
            created_at=now,
            updated_at=now,
        )
    )


def _check_links(conn: Connection, organization_id: int | None, contact_id: int | None) -> dict:
    errors = {}
    if organization_id is not None:
        found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
        if found is None:
            errors["organization_id"] = "That organization no longer exists."
    if contact_id is not None:
        found = conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first()
        if found is None:
            errors["contact_id"] = "That contact no longer exists."
    return errors


def create(conn: Connection, body: DealIn) -> dict:
    errors = {}
    if not body.sent("name"):
        errors["name"] = "Enter a name."
    if body.organization_id is None:
        errors["organization_id"] = "Choose an organization."
    errors.update(_check_links(conn, body.organization_id, body.contact_id))
    if errors:
        raise Invalid(errors)

    today = clock.today()
    stage = body.stage or "new"
    probability = body.probability if body.sent("probability") else PROBABILITY[stage]
    if body.sent("close_date"):
        close_date = body.close_date
    elif stage in CLOSED_STAGES:
        close_date = today
    else:
        close_date = today + timedelta(days=30)
    now = clock.now()
    new_id = conn.execute(
        insert(deals)
        .values(
            name=body.name,
            organization_id=body.organization_id,
            contact_id=body.contact_id,
            stage=stage,
            value=body.value if body.sent("value") else 0,
            probability=probability,
            close_date=close_date,
            position=top_position(conn, stage),
            created_at=now,
            updated_at=now,
        )
        .returning(deals.c.id)
    ).scalar_one()
    if stage == "won":
        # The name was checked above.
        convert_contact(conn, body.contact_id, new_id, cast(str, body.name))
    return get(conn, new_id)


def _apply_stage_change(
    conn: Connection,
    deal_id: int,
    old_stage: str,
    new_stage: str,
    values: dict,
    probability_given: bool,
    close_date_given: bool,
) -> None:
    """Spec 3.4: the stage's probability and (for Won or Lost) today's date,
    unless given with the change; a stage-change entry; top of the column."""
    record_stage_change(conn, deal_id, old_stage, new_stage)
    if not probability_given:
        values["probability"] = PROBABILITY[new_stage]
    if not close_date_given and new_stage in CLOSED_STAGES:
        values["close_date"] = clock.today()


def update_deal(conn: Connection, deal_id: int, body: DealIn) -> dict:
    current = _row(conn, deal_id)
    errors = {}
    # The organization can't be cleared from a deal that has one (decision 6).
    clears_organization = body.sent("organization_id") and body.organization_id is None
    if clears_organization and current["organization_id"] is not None:
        errors["organization_id"] = "Choose an organization."
    errors.update(
        _check_links(
            conn,
            body.organization_id if body.sent("organization_id") else None,
            body.contact_id if body.sent("contact_id") else None,
        )
    )
    if errors:
        raise Invalid(errors)

    values: dict[str, Any] = {}
    for field in ("name", "organization_id", "contact_id", "value", "probability", "close_date"):
        if body.sent(field):
            values[field] = getattr(body, field)
    if body.sent("organization_id") and body.organization_id is None:
        values.pop("organization_id")

    # A stage that's sent is never empty (DealIn checks it).
    new_stage: str = body.stage if body.stage is not None else current["stage"]
    stage_changed = new_stage != current["stage"]
    if stage_changed:
        values["stage"] = new_stage
        _apply_stage_change(
            conn,
            deal_id,
            current["stage"],
            new_stage,
            values,
            body.sent("probability"),
            body.sent("close_date"),
        )
        values["position"] = top_position(conn, new_stage, exclude_id=deal_id)

    if values:
        values["updated_at"] = clock.now()
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))

    if stage_changed and new_stage == "won":
        contact_id = values.get("contact_id", current["contact_id"])
        convert_contact(conn, contact_id, deal_id, values.get("name", current["name"]))
    return get(conn, deal_id)


def _renumber(conn: Connection, stage: str, exclude_id: int) -> None:
    ids = (
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage, deals.c.id != exclude_id)
            .order_by(deals.c.position, deals.c.id)
        )
        .scalars()
        .all()
    )
    for number, found_id in enumerate(ids, start=1):
        conn.execute(update(deals).where(deals.c.id == found_id).values(position=float(number)))


def _position_above(conn: Connection, stage: str, deal_id: int, before_id: int) -> float:
    """Halfway between before_id and the card above it, in the full column
    (hidden Won and Lost cards included, so they keep their places)."""
    for attempt in range(2):
        before_pos = conn.execute(select(deals.c.position).where(deals.c.id == before_id)).scalar_one()
        above_pos = conn.execute(
            select(func.max(deals.c.position)).where(
                deals.c.stage == stage,
                deals.c.id != deal_id,
                deals.c.id != before_id,
                deals.c.position <= before_pos,
            )
        ).scalar_one()
        if above_pos is None:
            return before_pos - 1
        if before_pos - above_pos >= MIN_GAP:
            return (above_pos + before_pos) / 2
        if attempt == 0:
            _renumber(conn, stage, deal_id)
    raise RuntimeError("positions could not be renumbered")


def move(conn: Connection, deal_id: int, body: MoveIn) -> None:
    """R-PIPE-2: move a card to a stage, above before_id or at the bottom."""
    if not body.sent("stage") or body.stage is None:
        raise Invalid({"stage": "Choose a stage."})
    current = _row(conn, deal_id)
    stage = body.stage
    before_id = body.before_id
    if before_id is not None:
        if before_id == deal_id:
            raise Invalid({"before_id": "A card can't be placed above itself."})
        before_stage = conn.execute(select(deals.c.stage).where(deals.c.id == before_id)).scalar_one_or_none()
        if before_stage != stage:
            raise Invalid({"before_id": "That card isn't in the column the deal moved to."})
        position = _position_above(conn, stage, deal_id, before_id)
    else:
        position = bottom_position(conn, stage, exclude_id=deal_id)

    values: dict = {"position": position}
    if stage != current["stage"]:
        values["stage"] = stage
        # Moves always use the stage's probability and today's date.
        _apply_stage_change(conn, deal_id, current["stage"], stage, values, False, False)
    values["updated_at"] = clock.now()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if stage != current["stage"] and stage == "won":
        convert_contact(conn, current["contact_id"], deal_id, current["name"])


def delete_impact(conn: Connection, deal_id: int) -> dict:
    row = _row(conn, deal_id)
    activity_n = conn.execute(select(func.count()).where(activities.c.deal_id == deal_id)).scalar_one()
    change_n = conn.execute(select(func.count()).where(stage_changes.c.deal_id == deal_id)).scalar_one()
    return {"name": row["name"], "activities": activity_n, "stage_changes": change_n}


def delete_deal(conn: Connection, deal_id: int) -> None:
    _row(conn, deal_id)
    # Activities and stage changes cascade. A "became a customer" entry keeps
    # the deal's name as text (deal_id is set to NULL).
    conn.execute(delete(deals).where(deals.c.id == deal_id))
