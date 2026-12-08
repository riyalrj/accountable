"""Activities: add, edit, delete and mark done (R-ACT-1, R-ACT-2)."""

from sqlalchemy import Connection, delete, insert, select, update

from backend import clock
from backend.db import activities, contacts, deals
from backend.errors import Invalid, NotFound
from backend.listing import iso_date, iso_utc
from backend.schemas import ActivityIn


def _select():
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, contacts.c.id == activities.c.contact_id).outerjoin(
            deals, deals.c.id == activities.c.deal_id
        )
    )


def serialize(row) -> dict:
    return {
        "id": row["id"],
        "type": row["type"],
        "contact_id": row["contact_id"],
        "contact_name": row["contact_name"],
        "deal_id": row["deal_id"],
        "deal_name": row["deal_name"],
        "description": row["description"],
        "occurred_at": iso_utc(row["occurred_at"]),
        "follow_up_date": iso_date(row["follow_up_date"]),
        "done": bool(row["done"]),
    }


def _row(conn: Connection, activity_id: int):
    row = conn.execute(_select().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("activity")
    return row


def get(conn: Connection, activity_id: int) -> dict:
    return serialize(_row(conn, activity_id))


def create(conn: Connection, body: ActivityIn) -> dict:
    errors = {}
    if (body.contact_id is None) == (body.deal_id is None):
        errors["contact_id"] = "Log the activity on a contact or a deal."
    elif body.contact_id is not None:
        if conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None:
            errors["contact_id"] = "That contact no longer exists."
    elif conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first() is None:
        errors["deal_id"] = "That deal no longer exists."
    if not body.sent("description"):
        errors["description"] = "Enter a description."
    if body.done and body.follow_up_date is None:
        errors["done"] = "Add a follow-up date first."
    if errors:
        raise Invalid(errors)
    now = clock.now()
    new_id = conn.execute(
        insert(activities)
        .values(
            type=body.type or "note",
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            occurred_at=body.occurred_at if body.sent("occurred_at") else now.replace(microsecond=0),
            follow_up_date=body.follow_up_date,
            done=bool(body.done) if body.follow_up_date is not None else False,
            created_at=now,
            updated_at=now,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return get(conn, new_id)


def update_activity(conn: Connection, activity_id: int, body: ActivityIn) -> dict:
    current = _row(conn, activity_id)
    values = {}
    for field in ("type", "description", "occurred_at", "follow_up_date", "done"):
        if body.sent(field):
            values[field] = getattr(body, field)
    follow_up = values.get("follow_up_date", current["follow_up_date"])
    if follow_up is None:
        if values.get("done"):
            raise Invalid({"done": "Add a follow-up date first."})
        # Removing the follow-up date clears done (plan decision).
        values["done"] = False
    if values:
        values["updated_at"] = clock.now()
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**values))
    return get(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    _row(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
