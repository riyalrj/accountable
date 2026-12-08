"""Organizations: list with counts, add, edit, delete (R-ORG-1, R-DEL-2)."""

from sqlalchemy import Connection, delete, func, insert, select, update

from backend import clock
from backend.db import contacts, deals, organizations
from backend.errors import Invalid, NotFound
from backend.listing import check_paging, count, iso_utc, order, page, search
from backend.schemas import OrganizationIn
from backend.services import deals as deal_service
from backend.stages import OPEN_STAGES

FIELDS = ("name", "website", "industry", "notes")


def _counts():
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
        .subquery("contact_counts")
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(deals.c.value).label("v"),
        )
        .where(deals.c.organization_id.is_not(None), deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery("open_deals")
    )
    return contact_counts, open_deals


def list_organizations(
    conn: Connection, q: str | None, sort: str, direction: str, page_number: int, size: int
) -> dict:
    check_paging(page_number, size)
    contact_counts, open_deals = _counts()
    contact_count = func.coalesce(contact_counts.c.n, 0).label("contacts")
    open_count = func.coalesce(open_deals.c.n, 0).label("open_deals")
    open_value = func.coalesce(open_deals.c.v, 0).label("open_value")
    stmt = (
        select(
            organizations.c.id,
            organizations.c.name,
            organizations.c.industry,
            organizations.c.website,
            contact_count,
            open_count,
            open_value,
        )
        .select_from(
            organizations.outerjoin(
                contact_counts, contact_counts.c.organization_id == organizations.c.id
            ).outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        )
    )
    stmt = search(
        stmt,
        [organizations.c.name, organizations.c.industry, organizations.c.website],
        q,
    )
    total = count(conn, search(select(organizations.c.id), [
        organizations.c.name, organizations.c.industry, organizations.c.website
    ], q))
    sortable = {
        "name": (organizations.c.name, "text"),
        "industry": (organizations.c.industry, "text"),
        "website": (organizations.c.website, "text"),
        "contacts": (contact_count, "number"),
        "open_deals": (open_count, "number"),
        "open_value": (open_value, "number"),
    }
    stmt = order(stmt, sortable, sort, direction, organizations.c.id)
    items = [dict(row) for row in page(conn, stmt, page_number, size)]
    return {"items": items, "total": total}


def _row(conn: Connection, org_id: int):
    row = conn.execute(select(organizations).where(organizations.c.id == org_id)).mappings().first()
    if row is None:
        raise NotFound("organization")
    return row


def _details(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "website": row["website"],
        "industry": row["industry"],
        "notes": row["notes"],
        "created_at": iso_utc(row["created_at"]),
        "updated_at": iso_utc(row["updated_at"]),
    }


def get(conn: Connection, org_id: int) -> dict:
    org = _details(_row(conn, org_id))
    people = conn.execute(
        select(
            contacts.c.id,
            contacts.c.name,
            contacts.c.job_title,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.status,
        )
        .where(contacts.c.organization_id == org_id)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    ).mappings()
    org["contacts"] = [dict(p) for p in people]
    org["deals"] = deal_service.list_for(conn, deals.c.organization_id == org_id)
    return org


def create(conn: Connection, body: OrganizationIn) -> dict:
    if not body.sent("name"):
        raise Invalid({"name": "Enter a name."})
    now = clock.now()
    values = {f: getattr(body, f) for f in FIELDS}
    new_id = conn.execute(
        insert(organizations).values(**values, created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return _details(_row(conn, new_id))


def update_organization(conn: Connection, org_id: int, body: OrganizationIn) -> dict:
    _row(conn, org_id)
    values = {f: getattr(body, f) for f in FIELDS if body.sent(f)}
    if values:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**values, updated_at=clock.now())
        )
    return _details(_row(conn, org_id))


def delete_impact(conn: Connection, org_id: int) -> dict:
    row = _row(conn, org_id)
    contact_n = conn.execute(
        select(func.count()).where(contacts.c.organization_id == org_id)
    ).scalar_one()
    deal_n = conn.execute(
        select(func.count()).where(deals.c.organization_id == org_id)
    ).scalar_one()
    return {"name": row["name"], "contacts": contact_n, "deals": deal_n}


def delete_organization(conn: Connection, org_id: int) -> None:
    _row(conn, org_id)
    # ON DELETE SET NULL leaves contacts and deals with no organization.
    conn.execute(delete(organizations).where(organizations.c.id == org_id))


def options(conn: Connection, q: str | None) -> list[dict]:
    stmt = search(
        select(organizations.c.id, organizations.c.name), [organizations.c.name], q
    ).order_by(func.lower(organizations.c.name), organizations.c.id).limit(20)
    return [dict(row) for row in conn.execute(stmt).mappings()]


def industries(conn: Connection) -> list[str]:
    stmt = (
        select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None))
        .distinct()
    )
    found = {row for row in conn.execute(stmt).scalars() if row}
    return sorted(found, key=lambda s: (s.lower(), s))
