"""Deals: the potential sales, with moving a card on the board and undoing it."""

from fastapi import APIRouter
from sqlalchemy import Connection, Select, delete, func, select

from backend import deal_rules, timelines
from backend.db import Db
from backend.people import Me
from backend.records import all_rows, check_links, find, one_row, with_names
from backend.schemas import DealChanges, Move, NewDeal, RecordId
from backend.tables import activities, contacts, deals, organizations, stage_changes

router = APIRouter()


def query() -> Select:
    """Deals, newest first, with the names they're linked to."""
    linked = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .order_by(deals.c.created_at.desc(), deals.c.id.desc())
    )
    return with_names(linked, deals)


def get_one(connection: Connection, id: int) -> dict:
    return one_row(connection, query().where(deals.c.id == id), "deal")


@router.get("/deals")
def list_deals(db: Db):
    with db.read() as connection:
        return all_rows(connection, query())


@router.post("/deals", status_code=201)
def add_deal(new: NewDeal, db: Db, me: Me):
    with db.write() as connection:
        values = new.given()
        check_links(connection, values)
        return get_one(connection, deal_rules.add(connection, values, me))


@router.get("/deals/{id}")
def read_deal(id: RecordId, db: Db):
    with db.read() as connection:
        its_activities = select(func.count(activities.c.id)).where(activities.c.deal_id == id)
        its_changes = select(func.count(stage_changes.c.id)).where(stage_changes.c.deal_id == id)
        return get_one(connection, id) | {
            "activity_count": connection.scalar(its_activities),
            "stage_change_count": connection.scalar(its_changes),
        }


@router.get("/deals/{id}/timeline")
def read_deal_timeline(id: RecordId, db: Db):
    with db.read() as connection:
        find(connection, deals, id)
        return timelines.of_deal(connection, id)


@router.patch("/deals/{id}")
def change_deal(id: RecordId, changes: DealChanges, db: Db, me: Me):
    with db.write() as connection:
        deal = find(connection, deals, id)
        values = changes.given()
        check_links(connection, values)
        deal_rules.change(connection, deal, values, me)
        return get_one(connection, id)


@router.post("/deals/{id}/move")
def move_deal(id: RecordId, move: Move, db: Db, me: Me):
    with db.write() as connection:
        deal = find(connection, deals, id)
        moved = deal_rules.move(connection, deal, move.stage, move.position, me)
        return {
            "deal": get_one(connection, id),
            "stage_change_id": moved.stage_change_id,
            # The message after a win names them.
            "new_customer": moved.new_customer,
        }


@router.post("/stage-changes/{id}/undo")
def undo_move(id: RecordId, db: Db, me: Me):
    with db.write() as connection:
        return get_one(connection, deal_rules.undo(connection, id, me))


@router.delete("/deals/{id}", status_code=204)
def delete_deal(id: RecordId, db: Db):
    """Its activities and stage changes go too. Its organization and main contact are kept."""
    with db.write() as connection:
        deal = find(connection, deals, id)
        connection.execute(delete(deals).where(deals.c.id == id))
        deal_rules.renumber(connection, deal["stage"])
