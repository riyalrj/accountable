"""Routes and queries for organizations."""

from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import Connection, Row, func, insert, select, union_all, update

from accountable import clock, rules
from accountable.db import Conn
from accountable.errors import NotFound
from accountable.listing import Paging, run_list
from accountable.schemas import (
    ListPage,
    Organization,
    OrganizationDeletePreview,
    OrganizationIn,
    OrganizationPatch,
    OrganizationRow,
)
from accountable.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _contact_counts():
    return (
        select(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery("contact_counts")
    )


def _open_deals():
    return (
        select(deals.c.organization_id, func.count().label("n"), func.sum(deals.c.value).label("value"))
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery("open_deals")
    )


def _listing_query():
    counts, open_deals = _contact_counts(), _open_deals()
    contact_count = func.coalesce(counts.c.n, 0)
    open_count = func.coalesce(open_deals.c.n, 0)
    open_value = func.coalesce(open_deals.c.value, 0)
    query = (
        select(
            organizations.c.id,
            organizations.c.name,
            organizations.c.website,
            organizations.c.industry,
            contact_count.label("contact_count"),
            open_count.label("open_deal_count"),
            open_value.label("open_value"),
        )
        .select_from(organizations)
        .outerjoin(counts, counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
    )
    sorts = {
        "name": organizations.c.name,
        "industry": organizations.c.industry,
        "website": organizations.c.website,
        "contacts": contact_count,
        "open_deals": open_count,
        "open_value": open_value,
    }
    return query, sorts


def _row(row: Row) -> dict[str, Any]:
    return {
        "id": row.id,
        "name": row.name,
        "website": row.website,
        "industry": row.industry,
        "contact_count": row.contact_count,
        "open_deal_count": row.open_deal_count,
        "open_value": row.open_value,
    }


@router.get("", response_model=ListPage[OrganizationRow])
def list_organizations(connection: Conn, params: Paging) -> dict[str, Any]:
    query, sorts = _listing_query()
    return run_list(
        connection,
        query,
        params,
        search_columns=[organizations.c.name, organizations.c.industry, organizations.c.website],
        sorts=sorts,
        default_sort="name",
        tie_breaker=organizations.c.id,
        to_item=_row,
    )


@router.get("/industries")
def industries(connection: Conn) -> list[str]:
    """The industries already in use, each once, for the suggestions in the form."""
    return list(
        connection.scalars(
            select(organizations.c.industry)
            .where(organizations.c.industry.is_not(None))
            .group_by(organizations.c.industry)
            .order_by(organizations.c.industry)
        )
    )


def exists(connection: Connection, organization_id: int) -> bool:
    return connection.scalar(select(organizations.c.id).where(organizations.c.id == organization_id)) is not None


def read(connection: Connection, organization_id: int) -> dict[str, Any]:
    query, _ = _listing_query()
    row = connection.execute(query.where(organizations.c.id == organization_id)).first()
    if row is None:
        raise NotFound
    details = connection.execute(
        select(organizations.c.notes, organizations.c.created_at, organizations.c.updated_at).where(
            organizations.c.id == organization_id
        )
    ).one()
    deal_count = connection.scalar(select(func.count()).where(deals.c.organization_id == organization_id))
    won_value = connection.scalar(
        select(func.coalesce(func.sum(deals.c.value), 0)).where(
            deals.c.organization_id == organization_id, deals.c.stage == "won"
        )
    )
    return {**_row(row), **details._asdict(), "deal_count": deal_count, "won_value": won_value}


@router.post("", status_code=201, response_model=Organization)
def create_organization(body: OrganizationIn, connection: Conn) -> dict[str, Any]:
    now = clock.now()
    new_id = connection.execute(
        insert(organizations).values(**body.model_dump(), created_at=now, updated_at=now).returning(organizations.c.id)
    ).scalar_one()
    return read(connection, new_id)


@router.get("/{organization_id}", response_model=Organization)
def get_organization(organization_id: int, connection: Conn) -> dict[str, Any]:
    return read(connection, organization_id)


@router.patch("/{organization_id}", response_model=Organization)
def update_organization(organization_id: int, body: OrganizationPatch, connection: Conn) -> dict[str, Any]:
    if not exists(connection, organization_id):
        raise NotFound
    changes = body.changes()
    connection.execute(
        update(organizations).where(organizations.c.id == organization_id).values(**changes, updated_at=clock.now())
    )
    return read(connection, organization_id)


@router.get("/{organization_id}/delete-preview", response_model=OrganizationDeletePreview)
def delete_preview(organization_id: int, connection: Conn) -> dict[str, Any]:
    name = connection.scalar(select(organizations.c.name).where(organizations.c.id == organization_id))
    if name is None:
        raise NotFound
    contact_ids = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    deal_ids = select(deals.c.id).where(deals.c.organization_id == organization_id)
    activity_ids = union_all(
        select(activities.c.id).where(activities.c.contact_id.in_(contact_ids)),
        select(activities.c.id).where(activities.c.deal_id.in_(deal_ids)),
    ).subquery()
    return {
        "name": name,
        "contacts": connection.scalar(select(func.count()).select_from(contact_ids.subquery())),
        "deals": connection.scalar(select(func.count()).select_from(deal_ids.subquery())),
        "activities": connection.scalar(select(func.count()).select_from(activity_ids)),
    }


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, connection: Conn) -> Response:
    """Its contacts, deals, their activities and stage changes go too, through the foreign keys."""
    if not exists(connection, organization_id):
        raise NotFound
    connection.execute(organizations.delete().where(organizations.c.id == organization_id))
    return Response(status_code=204)
