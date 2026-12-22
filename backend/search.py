"""GET /api/search: finds organizations, contacts and deals by any part of their name (F2 to F4).

The names are compared here, with `names.key`, and not by the database, because SQLite and Postgres
treat capitals differently. Only the ids and names of every record are read for that, and the rest
only for the few that are shown.
"""

from fastapi import APIRouter
from sqlalchemy import Connection, Select, Table, select

from backend import names
from backend.db import Db
from backend.errors import ApiError
from backend.records import all_rows
from backend.tables import contacts, deals, organizations

router = APIRouter(prefix="/search")

SHOWN = 5
LONGEST = 200
TOO_LONG = ApiError(422, f"Search for {LONGEST} characters or fewer.", {"q": "Too long."})


def best(connection: Connection, table: Table, wanted: str) -> tuple[list[int], int]:
    """The ids of the best matches, in order, and how many match in all"""
    matched = [
        (not key.startswith(wanted), key, id)
        for id, name in connection.execute(select(table.c.id, table.c.name))
        if wanted in (key := names.key(name))
    ]
    matched.sort()
    return [id for _, _, id in matched[:SHOWN]], len(matched)


def found(connection: Connection, query: Select, table: Table, wanted: str) -> dict:
    ids, total = best(connection, table, wanted)
    shown = {row["id"]: row for row in all_rows(connection, query.where(table.c.id.in_(ids)))}
    return {"total": total, "found": [shown[id] for id in ids]}


def details() -> dict[str, tuple[Select, Table]]:
    """What tells each record apart from others with a name like it (F4)"""
    org = organizations.c
    with_organization = organizations.alias("organization")
    organization_name = with_organization.c.name.label("organization_name")
    contact = contacts.c
    deal = deals.c
    return {
        "organizations": (select(org.id, org.name, org.industry), organizations),
        "contacts": (
            select(contact.id, contact.name, contact.job_title, organization_name).outerjoin(
                with_organization, with_organization.c.id == contact.organization_id
            ),
            contacts,
        ),
        "deals": (
            select(deal.id, deal.name, deal.stage, organization_name).outerjoin(
                with_organization, with_organization.c.id == deal.organization_id
            ),
            deals,
        ),
    }


@router.get("")
def search(db: Db, q: str = "") -> dict:
    if len(q) > LONGEST:
        raise TOO_LONG
    wanted = names.key(q.strip())
    with db.read() as connection:
        return {
            kind: found(connection, query, table, wanted) if wanted else {"total": 0, "found": []}
            for kind, (query, table) in details().items()
        }
