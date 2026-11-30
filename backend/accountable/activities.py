"""Routes for activities."""

from datetime import date
from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import Connection, insert, select, update

from accountable import clock, rules
from accountable.db import Conn
from accountable.errors import FieldError, NotFound
from accountable.schemas import Activity, ActivityIn, ActivityPatch
from accountable.tables import activities, contacts, deals

router = APIRouter(prefix="/activities", tags=["activities"])


def follow_up_flags(follow_up_date: date | None, done: bool) -> dict[str, Any]:
    """Whether a follow-up is overdue, and how many days away it is."""
    if follow_up_date is None:
        return {"overdue": False, "due_in_days": None}
    days = rules.due_in_days(follow_up_date, clock.today())
    return {"overdue": not done and days < 0, "due_in_days": days}


def read(connection: Connection, activity_id: int) -> dict[str, Any]:
    row = connection.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound
    data = row._asdict()
    return {**data, **follow_up_flags(data["follow_up_date"], data["done"])}


@router.post("", status_code=201, response_model=Activity)
def create_activity(body: ActivityIn, connection: Conn) -> dict[str, Any]:
    if (body.contact_id is None) == (body.deal_id is None):
        raise FieldError({"contact_id": "Log the activity on one contact or one deal"})
    if (
        body.contact_id is not None
        and connection.scalar(select(contacts.c.id).where(contacts.c.id == body.contact_id)) is None
    ):
        raise FieldError({"contact_id": "Choose a contact from the list"})
    if body.deal_id is not None and connection.scalar(select(deals.c.id).where(deals.c.id == body.deal_id)) is None:
        raise FieldError({"deal_id": "Choose a deal from the list"})
    now = clock.now()
    values = body.model_dump()
    values["occurred_at"] = values["occurred_at"] or now
    new_id = connection.execute(
        insert(activities).values(**values, created_at=now, updated_at=now).returning(activities.c.id)
    ).scalar_one()
    return read(connection, new_id)


@router.patch("/{activity_id}", response_model=Activity)
def update_activity(activity_id: int, body: ActivityPatch, connection: Conn) -> dict[str, Any]:
    read(connection, activity_id)
    changes = body.changes()
    connection.execute(
        update(activities).where(activities.c.id == activity_id).values(**changes, updated_at=clock.now())
    )
    return read(connection, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, connection: Conn) -> Response:
    read(connection, activity_id)
    connection.execute(activities.delete().where(activities.c.id == activity_id))
    return Response(status_code=204)
