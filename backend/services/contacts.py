"""Contacts: list with status counts, add, edit, delete (R-CON-1, R-TAB-6, R-DEL-3)."""

from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend import clock
from backend.db import activities, contacts, deals, organizations
from backend.errors import Invalid, NotFound
from backend.listing import check_paging, iso_utc, order, page, search
from backend.schemas import ContactIn
from backend.services import deals as deal_service
from backend.stages import STATUSES

FIELDS = ("name", "email", "phone", "job_title", "organization_id", "status")
SEARCH_COLUMNS = [
    contacts.c.name,
    contacts.c.email,
    contacts.c.phone,
    contacts.c.job_title,
    organizations.c.name,
]


def _select():
    return select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.email,
        contacts.c.phone,
        contacts.c.job_title,
        contacts.c.status,
        contacts.c.organization_id,
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
    )


def list_contacts(
    conn: Connection,
    q: str | None,
    status: str | None,
    sort: str,
    direction: str,
    page_number: int,
    size: int,
) -> dict:
    check_paging(page_number, size)
    if status is not None and status not in STATUSES:
        raise Invalid({"status": "Choose Lead, Qualified or Customer."})
    searched = search(_select(), SEARCH_COLUMNS, q)

    # The counts follow the search but not the status filter, so each
    # button says how many rows it would show (plan decision).
    count_stmt = search(
        select(contacts.c.status, func.count().label("n")).select_from(
            contacts.outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        ),
        SEARCH_COLUMNS,
        q,
    ).group_by(contacts.c.status)
    counts = {s: 0 for s in STATUSES}
    for row in conn.execute(count_stmt):
        counts[row.status] = row.n
    counts["all"] = sum(counts[s] for s in STATUSES)

    stmt = searched.where(contacts.c.status == status) if status else searched
    total = counts[status] if status else counts["all"]
    sortable = {
        "name": (contacts.c.name, "text"),
        "status": (contacts.c.status, "status"),
        "organization": (organizations.c.name, "text"),
        "job_title": (contacts.c.job_title, "text"),
        "email": (contacts.c.email, "text"),
        "phone": (contacts.c.phone, "text"),
    }
    stmt = order(stmt, sortable, sort, direction, contacts.c.id)
    items = [dict(row) for row in page(conn, stmt, page_number, size)]
    return {"items": items, "total": total, "counts": counts}


def _row(conn: Connection, contact_id: int):
    row = conn.execute(_select().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("contact")
    return row


def get(conn: Connection, contact_id: int) -> dict:
    result = dict(_row(conn, contact_id))
    stamps = conn.execute(
        select(contacts.c.created_at, contacts.c.updated_at).where(contacts.c.id == contact_id)
    ).one()
    result["created_at"] = iso_utc(stamps.created_at)
    result["updated_at"] = iso_utc(stamps.updated_at)
    result["deals"] = deal_service.list_for(conn, deals.c.contact_id == contact_id)
    return result


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    found = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if found is None:
        raise Invalid({"organization_id": "That organization no longer exists."})


def create(conn: Connection, body: ContactIn) -> dict:
    if not body.sent("name"):
        raise Invalid({"name": "Enter a name."})
    _check_organization(conn, body.organization_id)
    now = clock.now()
    values = {f: getattr(body, f) for f in FIELDS}
    values["status"] = body.status or "lead"
    new_id = conn.execute(
        insert(contacts).values(**values, created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get(conn, new_id)


def update_contact(conn: Connection, contact_id: int, body: ContactIn) -> dict:
    _row(conn, contact_id)
    if body.sent("status") and body.status is None:
        raise Invalid({"status": "Choose Lead, Qualified or Customer."})
    if body.sent("organization_id"):
        _check_organization(conn, body.organization_id)
    values = {f: getattr(body, f) for f in FIELDS if body.sent(f)}
    if values:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**values, updated_at=clock.now())
        )
    return get(conn, contact_id)


def delete_impact(conn: Connection, contact_id: int) -> dict:
    row = _row(conn, contact_id)
    activity_n = conn.execute(
        select(func.count()).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    deal_n = conn.execute(select(func.count()).where(deals.c.contact_id == contact_id)).scalar_one()
    return {"name": row["name"], "activities": activity_n, "deals": deal_n}


def delete_contact(conn: Connection, contact_id: int) -> None:
    _row(conn, contact_id)
    # Their activities and status changes cascade; their deals are kept with
    # no main contact (ON DELETE SET NULL).
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def options(conn: Connection, q: str | None, organization_id: int | None) -> list[dict]:
    """Up to 20 matches for pickers, the given organization's contacts first."""
    stmt = search(_select(), [contacts.c.name, contacts.c.email], q)
    ordering = [func.lower(contacts.c.name), contacts.c.id]
    if organization_id is not None:
        first = case((contacts.c.organization_id == organization_id, 0), else_=1)
        ordering.insert(0, first)
    stmt = stmt.order_by(*ordering).limit(20)
    return [
        {
            "id": row["id"],
            "name": row["name"],
            "organization_id": row["organization_id"],
            "organization_name": row["organization_name"],
        }
        for row in conn.execute(stmt).mappings()
    ]

