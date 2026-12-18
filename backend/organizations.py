"""Organizations: the companies we do business with."""

from fastapi import APIRouter
from sqlalchemy import Connection, Select, delete, func, insert, select, update

from backend import clock, contacts, deals, tables
from backend.db import Db
from backend.records import all_rows, find, one_row
from backend.schemas import NewOrganization, OrganizationChanges, RecordId
from backend.stages import OPEN_STAGES
from backend.tables import organizations

router = APIRouter(prefix="/organizations")


def query() -> Select:
    """Organizations with the counts their table shows."""
    contact = tables.contacts.c
    deal = tables.deals.c
    its_open_deals = (deal.organization_id == organizations.c.id) & deal.stage.in_(OPEN_STAGES)
    contact_count = select(func.count(contact.id)).where(
        contact.organization_id == organizations.c.id
    )
    open_deal_count = select(func.count(deal.id)).where(its_open_deals)
    open_value = select(func.coalesce(func.sum(deal.value), 0)).where(its_open_deals)
    return select(
        organizations,
        contact_count.scalar_subquery().label("contact_count"),
        open_deal_count.scalar_subquery().label("open_deal_count"),
        open_value.scalar_subquery().label("open_value"),
    ).order_by(func.lower(organizations.c.name), organizations.c.id)


def get_one(connection: Connection, id: int) -> dict:
    return one_row(connection, query().where(organizations.c.id == id), "organization")


@router.get("")
def list_organizations(db: Db):
    with db.read() as connection:
        return all_rows(connection, query())


@router.post("", status_code=201)
def add_organization(new: NewOrganization, db: Db):
    with db.write() as connection:
        values = new.model_dump() | {"created_at": clock.stamp(clock.now())}
        id = connection.execute(insert(organizations).values(values)).inserted_primary_key.id
        return get_one(connection, id)


@router.get("/{id}")
def read_organization(id: RecordId, db: Db):
    with db.read() as connection:
        its_contacts = contacts.query().where(tables.contacts.c.organization_id == id)
        its_deals = deals.query().where(tables.deals.c.organization_id == id)
        return get_one(connection, id) | {
            "contacts": all_rows(connection, its_contacts),
            "deals": all_rows(connection, its_deals),
        }


@router.patch("/{id}")
def change_organization(id: RecordId, changes: OrganizationChanges, db: Db):
    with db.write() as connection:
        find(connection, organizations, id)
        if values := changes.given():
            connection.execute(update(organizations).where(organizations.c.id == id).values(values))
        return get_one(connection, id)


@router.delete("/{id}", status_code=204)
def delete_organization(id: RecordId, db: Db):
    """Its contacts and deals are kept. The database empties their link to it."""
    with db.write() as connection:
        find(connection, organizations, id)
        connection.execute(delete(organizations).where(organizations.c.id == id))
