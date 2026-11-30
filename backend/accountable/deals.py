"""Routes and queries for deals, including move."""

from typing import Annotated, Any

from fastapi import APIRouter, Query, Response
from sqlalchemy import Connection, Row, bindparam, func, insert, select, update
from sqlalchemy.orm import aliased

from accountable import clock, rules
from accountable import contacts as contact_queries
from accountable import organizations as orgs
from accountable.db import Conn
from accountable.errors import FieldError, NotFound, required
from accountable.listing import Paging, ordered, run_list
from accountable.schemas import Deal, DealDeletePreview, DealIn, DealMove, DealPatch, DealRow, ListPage, StageKey
from accountable.tables import activities, contacts, deals, organizations, stage_changes

router = APIRouter(prefix="/deals", tags=["deals"])

main_contact = aliased(contacts, name="main_contact")

_COLUMNS = (
    deals.c.id,
    deals.c.name,
    deals.c.stage,
    deals.c.value,
    deals.c.probability,
    deals.c.close_date,
    deals.c.organization_id,
    organizations.c.name.label("organization_name"),
    deals.c.contact_id,
    main_contact.c.name.label("contact_name"),
)


def _base():
    return (
        select(*_COLUMNS)
        .select_from(deals)
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(main_contact, deals.c.contact_id == main_contact.c.id)
    )


def _row(row: Row) -> dict[str, Any]:
    return {
        "id": row.id,
        "name": row.name,
        "organization": {"id": row.organization_id, "name": row.organization_name},
        "contact": {"id": row.contact_id, "name": row.contact_name} if row.contact_id else None,
        "stage": row.stage,
        "value": row.value,
        "probability": row.probability,
        "close_date": row.close_date,
        "late": rules.is_late(row.stage, row.close_date, clock.today()),
    }


@router.get("", response_model=ListPage[DealRow])
def list_deals(
    connection: Conn,
    params: Paging,
    stage: StageKey | None = None,
    organization_id: Annotated[int | None, Query()] = None,
    contact_id: Annotated[int | None, Query()] = None,
    late: bool = False,
) -> dict[str, Any]:
    query = _base()
    if stage:
        query = query.where(deals.c.stage == stage)
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    if late:
        query = query.where(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < clock.today())
    return run_list(
        connection,
        query,
        params,
        search_columns=[deals.c.name, organizations.c.name, main_contact.c.name],
        sorts={
            "name": deals.c.name,
            "organization": organizations.c.name,
            "contact": main_contact.c.name,
            "stage": ordered(deals.c.stage, rules.STAGE_KEYS),
            "value": deals.c.value,
            "probability": deals.c.probability,
            "close_date": deals.c.close_date,
        },
        default_sort="close_date",
        tie_breaker=deals.c.id,
        to_item=_row,
    )


def read(connection: Connection, deal_id: int) -> dict[str, Any]:
    row = connection.execute(
        _base().add_columns(deals.c.position, deals.c.created_at, deals.c.updated_at).where(deals.c.id == deal_id)
    ).first()
    if row is None:
        raise NotFound
    return {
        **_row(row),
        "expected": rules.expected_revenue(row.value, row.probability),
        "position": row.position,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def _current(connection: Connection, deal_id: int) -> Row:
    row = connection.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound
    return row


def _top_of_column(connection: Connection, stage: str) -> int:
    top = connection.scalar(select(func.min(deals.c.position)).where(deals.c.stage == stage))
    return rules.top_position([] if top is None else [top])


def _resolve_contact(
    connection: Connection, organization_id: int, contact_id: int | None, set_by_hand: bool
) -> tuple[int | None, str | None]:
    """The main contact after the edit, and their status. Raises a 422 for a contact chosen by hand
    who doesn't work at the deal's organization."""
    if contact_id is None:
        return None, None
    found, contact_org, status = contact_queries.organization_of(connection, contact_id)
    if not found:
        if set_by_hand:
            raise FieldError({"contact_id": "Choose a contact from the list"})
        return None, None
    try:
        kept = rules.main_contact_after_edit(
            organization_id=organization_id,
            contact_id=contact_id,
            contact_organization_id=contact_org,
            contact_set_by_hand=set_by_hand,
        )
    except rules.MainContactError as error:
        raise FieldError({"contact_id": str(error)}) from error
    return kept, status if kept else None


def _write_edit(connection: Connection, deal_id: int | None, edit: rules.DealEdit, contact_id: int | None) -> int:
    """Writes the deal, its stage-change entry and the contact's new status, in the caller's transaction."""
    now = clock.now()
    if deal_id is None:
        deal_id = connection.execute(
            insert(deals).values(**edit.fields, created_at=now, updated_at=now).returning(deals.c.id)
        ).scalar_one()
    elif edit.fields:
        connection.execute(update(deals).where(deals.c.id == deal_id).values(**edit.fields, updated_at=now))
    if edit.stage_change:
        from_stage, to_stage = edit.stage_change
        connection.execute(
            insert(stage_changes).values(deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=now)
        )
    if edit.contact_becomes_customer and contact_id is not None:
        connection.execute(
            update(contacts).where(contacts.c.id == contact_id).values(status="customer", updated_at=now)
        )
    return deal_id


@router.post("", status_code=201, response_model=Deal)
def create_deal(body: DealIn, connection: Conn) -> dict[str, Any]:
    sent = body.model_dump(exclude_unset=True)
    for field in ("stage", "close_date"):
        if field in sent and sent[field] is None:
            raise FieldError({field: required(field)})
    if not orgs.exists(connection, body.organization_id):
        raise FieldError({"organization_id": "Choose an organization from the list"})
    contact_id, status = _resolve_contact(connection, body.organization_id, body.contact_id, set_by_hand=True)

    changes = body.model_dump()
    changes["contact_id"] = contact_id
    edit = rules.edit_deal(None, changes, clock.today(), contact_status=status)
    edit.fields["position"] = _top_of_column(connection, edit.fields["stage"])
    deal_id = _write_edit(connection, None, edit, contact_id)
    return read(connection, deal_id)


@router.get("/{deal_id}", response_model=Deal)
def get_deal(deal_id: int, connection: Conn) -> dict[str, Any]:
    return read(connection, deal_id)


@router.patch("/{deal_id}", response_model=Deal)
def update_deal(deal_id: int, body: DealPatch, connection: Conn) -> dict[str, Any]:
    """Only the fields sent are passed to the rules, so they know what was set by hand."""
    current = _current(connection, deal_id)
    changes = body.changes()

    organization_id = changes.get("organization_id", current.organization_id)
    if organization_id != current.organization_id and not orgs.exists(connection, organization_id):
        raise FieldError({"organization_id": "Choose an organization from the list"})
    contact_sent = "contact_id" in changes
    contact_id, status = _resolve_contact(
        connection,
        organization_id,
        changes["contact_id"] if contact_sent else current.contact_id,
        set_by_hand=contact_sent,
    )
    if contact_id != current.contact_id:
        changes["contact_id"] = contact_id

    edit = rules.edit_deal(current._asdict(), changes, clock.today(), contact_status=status)
    if edit.stage_change:
        edit.fields["position"] = _top_of_column(connection, edit.fields["stage"])
    _write_edit(connection, deal_id, edit, contact_id)
    return read(connection, deal_id)


@router.post("/{deal_id}/move", response_model=Deal)
def move_deal(deal_id: int, body: DealMove, connection: Conn) -> dict[str, Any]:
    """Puts the deal just above before_id, or at the bottom when it's null, and renumbers the column."""
    current = _current(connection, deal_id)
    column = list(
        connection.scalars(select(deals.c.id).where(deals.c.stage == body.stage).order_by(deals.c.position, deals.c.id))
    )
    others = [other for other in column if other != deal_id]
    if body.before_id is None or body.before_id == deal_id:
        if body.before_id == deal_id and current.stage == body.stage:
            return read(connection, deal_id)
        new_order = [*others, deal_id]
    else:
        if body.before_id not in others:
            raise FieldError({"before_id": "Choose a deal in that stage"})
        index = others.index(body.before_id)
        new_order = [*others[:index], deal_id, *others[index:]]

    if current.stage == body.stage and new_order == column:
        return read(connection, deal_id)

    if current.stage != body.stage:
        _, status = _resolve_contact(connection, current.organization_id, current.contact_id, set_by_hand=False)
        edit = rules.edit_deal(current._asdict(), {"stage": body.stage}, clock.today(), contact_status=status)
        _write_edit(connection, deal_id, edit, current.contact_id)

    connection.execute(
        update(deals).where(deals.c.id == bindparam("deal_id")).values(position=bindparam("new_position")),
        [{"deal_id": moved, "new_position": position} for position, moved in enumerate(new_order)],
    )
    return read(connection, deal_id)


@router.get("/{deal_id}/delete-preview", response_model=DealDeletePreview)
def delete_preview(deal_id: int, connection: Conn) -> dict[str, Any]:
    current = _current(connection, deal_id)
    return {
        "name": current.name,
        "activities": connection.scalar(select(func.count()).where(activities.c.deal_id == deal_id)),
    }


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, connection: Conn) -> Response:
    """Its activities and stage changes go too, through the foreign keys."""
    _current(connection, deal_id)
    connection.execute(deals.delete().where(deals.c.id == deal_id))
    return Response(status_code=204)
