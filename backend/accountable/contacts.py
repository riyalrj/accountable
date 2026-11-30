"""Routes and queries for contacts."""

from typing import Annotated, Any

from fastapi import APIRouter, Query, Response
from sqlalchemy import Connection, Row, func, insert, select, update

from accountable import clock, rules
from accountable import organizations as orgs
from accountable.db import Conn
from accountable.errors import FieldError, NotFound
from accountable.listing import Paging, ordered, run_list
from accountable.schemas import Contact, ContactDeletePreview, ContactIn, ContactPatch, ContactRow, ListPage, Status
from accountable.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/contacts", tags=["contacts"])

_COLUMNS = (
    contacts.c.id,
    contacts.c.name,
    contacts.c.email,
    contacts.c.phone,
    contacts.c.job_title,
    contacts.c.status,
    contacts.c.organization_id,
    organizations.c.name.label("organization_name"),
)


def _base():
    return (
        select(*_COLUMNS)
        .select_from(contacts)
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )


def _row(row: Row) -> dict[str, Any]:
    return {
        "id": row.id,
        "name": row.name,
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "status": row.status,
        "organization": {"id": row.organization_id, "name": row.organization_name} if row.organization_id else None,
    }


@router.get("", response_model=ListPage[ContactRow])
def list_contacts(
    connection: Conn,
    params: Paging,
    status: Status | None = None,
    organization_id: Annotated[int | None, Query()] = None,
) -> dict[str, Any]:
    query = _base()
    if status:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    return run_list(
        connection,
        query,
        params,
        search_columns=[
            contacts.c.name,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.job_title,
            organizations.c.name,
        ],
        sorts={
            "name": contacts.c.name,
            "organization": organizations.c.name,
            "job_title": contacts.c.job_title,
            "email": contacts.c.email,
            "phone": contacts.c.phone,
            "status": ordered(contacts.c.status, rules.CONTACT_STATUSES),
        },
        default_sort="name",
        tie_breaker=contacts.c.id,
        to_item=_row,
    )


def read(connection: Connection, contact_id: int) -> dict[str, Any]:
    row = connection.execute(
        select(*_COLUMNS, contacts.c.created_at, contacts.c.updated_at)
        .select_from(contacts)
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .where(contacts.c.id == contact_id)
    ).first()
    if row is None:
        raise NotFound
    return {**_row(row), "created_at": row.created_at, "updated_at": row.updated_at}


def organization_of(connection: Connection, contact_id: int) -> tuple[bool, int | None, str | None]:
    """(exists, organization_id, status) for a contact."""
    row = connection.execute(
        select(contacts.c.organization_id, contacts.c.status).where(contacts.c.id == contact_id)
    ).first()
    if row is None:
        return False, None, None
    return True, row.organization_id, row.status


def _check_organization(connection: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not orgs.exists(connection, organization_id):
        raise FieldError({"organization_id": "Choose an organization from the list"})


@router.post("", status_code=201, response_model=Contact)
def create_contact(body: ContactIn, connection: Conn) -> dict[str, Any]:
    _check_organization(connection, body.organization_id)
    now = clock.now()
    new_id = connection.execute(
        insert(contacts).values(**body.model_dump(), created_at=now, updated_at=now).returning(contacts.c.id)
    ).scalar_one()
    return read(connection, new_id)


@router.get("/{contact_id}", response_model=Contact)
def get_contact(contact_id: int, connection: Conn) -> dict[str, Any]:
    return read(connection, contact_id)


@router.patch("/{contact_id}", response_model=Contact)
def update_contact(contact_id: int, body: ContactPatch, connection: Conn) -> dict[str, Any]:
    found, old_organization_id, _status = organization_of(connection, contact_id)
    if not found:
        raise NotFound
    changes = body.changes()
    if "organization_id" in changes:
        new_organization_id = changes["organization_id"]
        _check_organization(connection, new_organization_id)
        if rules.contact_leaves_old_deals(old_organization_id, new_organization_id):
            # Concern 4: the deals at their old organization are left with no main contact.
            connection.execute(
                update(deals)
                .where(deals.c.contact_id == contact_id, deals.c.organization_id == old_organization_id)
                .values(contact_id=None, updated_at=clock.now())
            )
    connection.execute(update(contacts).where(contacts.c.id == contact_id).values(**changes, updated_at=clock.now()))
    return read(connection, contact_id)


@router.get("/{contact_id}/delete-preview", response_model=ContactDeletePreview)
def delete_preview(contact_id: int, connection: Conn) -> dict[str, Any]:
    contact = read(connection, contact_id)
    return {
        "name": contact["name"],
        "activities": connection.scalar(select(func.count()).where(activities.c.contact_id == contact_id)),
        "deals": connection.scalar(select(func.count()).where(deals.c.contact_id == contact_id)),
        "organization": contact["organization"],
    }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, connection: Conn) -> Response:
    """Their activities go too. Their deals stay, with no main contact (ON DELETE SET NULL)."""
    found, _, _ = organization_of(connection, contact_id)
    if not found:
        raise NotFound
    connection.execute(contacts.delete().where(contacts.c.id == contact_id))
    return Response(status_code=204)
