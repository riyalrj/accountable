"""Deal and contact timelines: activities and stage changes merged with union_all, newest first."""

from typing import Annotated, Any

from fastapi import APIRouter, Query
from sqlalchemy import ColumnElement, Connection, Select, literal, null, select, union_all

from accountable import rules
from accountable.activities import follow_up_flags
from accountable.db import Conn
from accountable.errors import NotFound
from accountable.schemas import Timeline
from accountable.tables import activities, contacts, deals, stage_changes

router = APIRouter(tags=["timelines"])


def activity_entries(*where: ColumnElement, with_deal: bool = False) -> Select:
    query = select(
        literal("activity").label("kind"),
        activities.c.id,
        activities.c.occurred_at.label("at"),
        activities.c.type,
        activities.c.description,
        activities.c.follow_up_date,
        activities.c.done,
        activities.c.contact_id,
        activities.c.deal_id,
        null().label("from_stage"),
        null().label("to_stage"),
        (deals.c.id if with_deal else null()).label("deal_ref_id"),
        (deals.c.name if with_deal else null()).label("deal_ref_name"),
    )
    if with_deal:
        query = query.select_from(activities.join(deals, activities.c.deal_id == deals.c.id))
    return query.where(*where)


def stage_change_entries(*where: ColumnElement, with_deal: bool = False) -> Select:
    query = select(
        literal("stage_change").label("kind"),
        stage_changes.c.id,
        stage_changes.c.changed_at.label("at"),
        null().label("type"),
        null().label("description"),
        null().label("follow_up_date"),
        null().label("done"),
        null().label("contact_id"),
        stage_changes.c.deal_id,
        stage_changes.c.from_stage,
        stage_changes.c.to_stage,
        (deals.c.id if with_deal else null()).label("deal_ref_id"),
        (deals.c.name if with_deal else null()).label("deal_ref_name"),
    )
    if with_deal:
        query = query.select_from(stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id))
    return query.where(*where)


def entry(row: Any) -> dict[str, Any]:
    item: dict[str, Any] = {"kind": row.kind, "id": row.id, "at": row.at, "deal_id": row.deal_id}
    if row.kind == "activity":
        item.update(
            type=row.type,
            description=row.description,
            follow_up_date=row.follow_up_date,
            done=bool(row.done),
            contact_id=row.contact_id,
            **follow_up_flags(row.follow_up_date, bool(row.done)),
        )
    else:
        item.update(from_stage=row.from_stage, to_stage=row.to_stage)
    if row.deal_ref_id is not None:
        item["deal"] = {"id": row.deal_ref_id, "name": row.deal_ref_name}
    return item


def newest_first(connection: Connection, *parts: Select, offset: int, limit: int) -> list[dict[str, Any]]:
    merged = union_all(*parts).subquery("entries")
    rows = connection.execute(
        select(merged)
        .order_by(merged.c.at.desc(), merged.c.id.desc(), merged.c.kind.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [entry(row) for row in rows]


def _page(entries: list[dict[str, Any]]) -> dict[str, Any]:
    return {"items": entries[: rules.TIMELINE_PAGE], "has_more": len(entries) > rules.TIMELINE_PAGE}


Offset = Annotated[int, Query(ge=0)]


@router.get("/deals/{deal_id}/timeline", response_model=Timeline)
def deal_timeline(deal_id: int, connection: Conn, offset: Offset = 0) -> dict[str, Any]:
    if connection.scalar(select(deals.c.id).where(deals.c.id == deal_id)) is None:
        raise NotFound
    entries = newest_first(
        connection,
        activity_entries(activities.c.deal_id == deal_id),
        stage_change_entries(stage_changes.c.deal_id == deal_id),
        offset=offset,
        limit=rules.TIMELINE_PAGE + 1,
    )
    return _page(entries)


@router.get("/contacts/{contact_id}/timeline", response_model=Timeline)
def contact_timeline(contact_id: int, connection: Conn, offset: Offset = 0) -> dict[str, Any]:
    """Their own activities, plus the activities and stage changes of the deals where they are
    the main contact now (concern 5)."""
    if connection.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is None:
        raise NotFound
    entries = newest_first(
        connection,
        activity_entries(activities.c.contact_id == contact_id),
        activity_entries(deals.c.contact_id == contact_id, with_deal=True),
        stage_change_entries(deals.c.contact_id == contact_id, with_deal=True),
        offset=offset,
        limit=rules.TIMELINE_PAGE + 1,
    )
    return _page(entries)
