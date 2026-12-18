"""Contacts: the people we deal with. A lead is a contact with the lead status."""

from fastapi import APIRouter
from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend import clock, deals, tables, timelines
from backend.db import Db
from backend.records import all_rows, check_links, find, one_row
from backend.schemas import ContactChanges, NewContact, RecordId
from backend.tables import activities, contacts, organizations

router = APIRouter(prefix="/contacts")


def query() -> Select:
    return (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )


def get_one(connection: Connection, id: int) -> dict:
    return one_row(connection, query().where(contacts.c.id == id), "contact")


@router.get("")
def list_contacts(db: Db):
    with db.read() as connection:
        return all_rows(connection, query())


@router.post("", status_code=201)
def add_contact(new: NewContact, db: Db):
    with db.write() as connection:
        values = new.model_dump() | {"created_at": clock.stamp(clock.now())}
        check_links(connection, values)
        id = connection.execute(insert(contacts).values(values)).inserted_primary_key.id
        return get_one(connection, id)


@router.get("/{id}")
def read_contact(id: RecordId, db: Db):
    with db.read() as connection:
        their_deals = deals.query().where(tables.deals.c.contact_id == id)
        own_activities = select(func.count(activities.c.id)).where(activities.c.contact_id == id)
        return get_one(connection, id) | {
            "deals": all_rows(connection, their_deals),
            "activity_count": connection.scalar(own_activities),
        }


@router.get("/{id}/timeline")
def read_contact_timeline(id: RecordId, db: Db):
    with db.read() as connection:
        find(connection, contacts, id)
        return timelines.of_contact(connection, id)


@router.patch("/{id}")
def change_contact(id: RecordId, changes: ContactChanges, db: Db):
    with db.write() as connection:
        find(connection, contacts, id)
        if values := changes.given():
            check_links(connection, values)
            connection.execute(update(contacts).where(contacts.c.id == id).values(values))
        return get_one(connection, id)


@router.delete("/{id}", status_code=204)
def delete_contact(id: RecordId, db: Db):
    """Their own activities go too. The deals they were the main contact for are kept."""
    with db.write() as connection:
        find(connection, contacts, id)
        connection.execute(delete(contacts).where(contacts.c.id == id))
