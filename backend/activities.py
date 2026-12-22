"""Activities: notes, calls and emails, with an optional follow-up."""

from fastapi import APIRouter
from sqlalchemy import delete, update

from backend import timelines
from backend.db import Db
from backend.errors import wrong
from backend.people import Me
from backend.records import add_row, added_by, changed_by, check_links, find, what_changed
from backend.schemas import ActivityChanges, NewActivity, RecordId
from backend.tables import activities

router = APIRouter(prefix="/activities")


@router.post("", status_code=201)
def add_activity(new: NewActivity, db: Db, me: Me):
    with db.write() as connection:
        values = new.model_dump() | added_by(me)
        if (values["contact_id"] is None) == (values["deal_id"] is None):
            raise wrong({"contact_id": "Choose one contact or one deal."})
        check_links(connection, values)
        values["done"] = values["done"] and values["follow_up_date"] is not None
        id = add_row(connection, activities, values)
        return timelines.of_activity(connection, id)


@router.patch("/{id}")
def change_activity(id: RecordId, changes: ActivityChanges, db: Db, me: Me):
    with db.write() as connection:
        activity = find(connection, activities, id)
        values = changes.given()
        day = values.get("follow_up_date", activity["follow_up_date"])
        # Done is about one follow-up date. A new date is still to do, and with no date there's
        # nothing to have done.
        done = values.get("done", activity["done"] and day == activity["follow_up_date"])
        values["done"] = done and day is not None
        if values := what_changed(activity, values):
            changed = update(activities).where(activities.c.id == id)
            connection.execute(changed.values(values | changed_by(me)))
        return timelines.of_activity(connection, id)


@router.delete("/{id}", status_code=204)
def delete_activity(id: RecordId, db: Db):
    with db.write() as connection:
        find(connection, activities, id)
        connection.execute(delete(activities).where(activities.c.id == id))
