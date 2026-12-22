"""Contacts: the people we deal with. A lead is a contact with the lead status."""

from fastapi import APIRouter
from sqlalchemy import Connection, Select, delete, func, select, update

from backend import deals, names, tables, timelines
from backend.db import Db
from backend.people import Me
from backend.records import (
    add_row,
    added_by,
    all_rows,
    changed_by,
    check_links,
    find,
    one_row,
    what_changed,
    with_names,
)
from backend.schemas import ContactChanges, NewContact, RecordId
from backend.tables import activities, contacts, organizations

router = APIRouter(prefix="/contacts")


def query() -> Select:
    """Contacts with their organization's name. `names.in_order` puts them in order."""
    return with_names(
        select(contacts, organizations.c.name.label("organization_name")).outerjoin(
            organizations, contacts.c.organization_id == organizations.c.id
        ),
        contacts,
    )


def get_one(connection: Connection, id: int) -> dict:
    return one_row(connection, query().where(contacts.c.id == id), "contact")


@router.get("")
def list_contacts(db: Db):
    with db.read() as connection:
        return names.in_order(all_rows(connection, query()))


@router.post("", status_code=201)
def add_contact(new: NewContact, db: Db, me: Me):
    with db.write() as connection:
        values = new.model_dump() | added_by(me)
        check_links(connection, values)
        return get_one(connection, add_row(connection, contacts, values))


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
def change_contact(id: RecordId, changes: ContactChanges, db: Db, me: Me):
    with db.write() as connection:
        contact = find(connection, contacts, id)
        values = changes.given()
        check_links(connection, values)
        if values := what_changed(contact, values):
            changed = update(contacts).where(contacts.c.id == id)
            connection.execute(changed.values(values | changed_by(me)))
        return get_one(connection, id)


@router.delete("/{id}", status_code=204)
def delete_contact(id: RecordId, db: Db):
    """Their own activities go too. The deals they were the main contact for are kept."""
    with db.write() as connection:
        find(connection, contacts, id)
        connection.execute(delete(contacts).where(contacts.c.id == id))
