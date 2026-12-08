"""Timelines: activities, stage changes and "became a customer" entries in one
shape, newest first, paged in SQL (R-PAGE-2 to R-PAGE-4, decision 10)."""

from sqlalchemy import (
    Boolean,
    ColumnElement,
    Connection,
    Date,
    Integer,
    String,
    Text,
    cast,
    func,
    literal,
    null,
    select,
    union_all,
)

from backend import clock
from backend.db import activities, contacts, deals, stage_changes, status_changes
from backend.errors import NotFound
from backend.listing import iso_date, iso_utc

PAGE = 50


def _activities(where: ColumnElement):
    return (
        select(
            literal("activity", String).label("kind"),
            literal(0, Integer).label("kind_rank"),
            activities.c.id.label("id"),
            activities.c.occurred_at.label("at"),
            activities.c.type.label("type"),
            activities.c.description.label("description"),
            activities.c.follow_up_date.label("follow_up_date"),
            activities.c.done.label("done"),
            cast(null(), String).label("from_value"),
            cast(null(), String).label("to_value"),
            activities.c.deal_id.label("deal_id"),
            deals.c.name.label("deal_name"),
            activities.c.contact_id.label("contact_id"),
            contacts.c.name.label("contact_name"),
        )
        .select_from(
            activities.outerjoin(deals, deals.c.id == activities.c.deal_id).outerjoin(
                contacts, contacts.c.id == activities.c.contact_id
            )
        )
        .where(where)
    )


def _stage_changes(where: ColumnElement):
    return (
        select(
            literal("stage_change", String).label("kind"),
            literal(1, Integer).label("kind_rank"),
            stage_changes.c.id.label("id"),
            stage_changes.c.changed_at.label("at"),
            cast(null(), String).label("type"),
            cast(null(), Text).label("description"),
            cast(null(), Date).label("follow_up_date"),
            cast(null(), Boolean).label("done"),
            stage_changes.c.from_stage.label("from_value"),
            stage_changes.c.to_stage.label("to_value"),
            stage_changes.c.deal_id.label("deal_id"),
            deals.c.name.label("deal_name"),
            cast(null(), Integer).label("contact_id"),
            cast(null(), String).label("contact_name"),
        )
        .select_from(stage_changes.join(deals, deals.c.id == stage_changes.c.deal_id))
        .where(where)
    )


def _status_changes(where: ColumnElement):
    return (
        select(
            literal("status_change", String).label("kind"),
            literal(2, Integer).label("kind_rank"),
            status_changes.c.id.label("id"),
            status_changes.c.changed_at.label("at"),
            cast(null(), String).label("type"),
            cast(null(), Text).label("description"),
            cast(null(), Date).label("follow_up_date"),
            cast(null(), Boolean).label("done"),
            status_changes.c.from_status.label("from_value"),
            status_changes.c.to_status.label("to_value"),
            status_changes.c.deal_id.label("deal_id"),
            # The name stays as text if the deal is deleted (R-DEL-4).
            status_changes.c.deal_name.label("deal_name"),
            status_changes.c.contact_id.label("contact_id"),
            contacts.c.name.label("contact_name"),
        )
        .select_from(status_changes.join(contacts, contacts.c.id == status_changes.c.contact_id))
        .where(where)
    )


def serialize(row) -> dict:
    deal = None
    if row["deal_id"] is not None or row["deal_name"] is not None:
        deal = {"id": row["deal_id"], "name": row["deal_name"]}
    contact = None
    if row["contact_id"] is not None:
        contact = {"id": row["contact_id"], "name": row["contact_name"]}
    done = row["done"]
    return {
        "kind": row["kind"],
        "id": row["id"],
        "at": iso_utc(row["at"]),
        "type": row["type"],
        "description": row["description"],
        "follow_up_date": iso_date(row["follow_up_date"]),
        "done": bool(done) if done is not None else None,
        "from": row["from_value"],
        "to": row["to_value"],
        "deal": deal,
        "contact": contact,
    }


def _page(conn: Connection, parts: list, offset: int, limit: int) -> dict:
    entries = union_all(*parts).subquery("entries")
    total = conn.execute(select(func.count()).select_from(entries)).scalar_one()
    stmt = (
        select(entries)
        .order_by(entries.c.at.desc(), entries.c.kind_rank.desc(), entries.c.id.desc())
        .limit(limit)
        .offset(offset)
    )
    items = [serialize(row) for row in conn.execute(stmt).mappings()]
    return {"items": items, "total": total}


def _check_paging(offset: int, limit: int) -> tuple[int, int]:
    return max(offset, 0), min(max(limit, 1), 200)


def deal_timeline(conn: Connection, deal_id: int, offset: int = 0, limit: int = PAGE) -> dict:
    if conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise NotFound("deal")
    offset, limit = _check_paging(offset, limit)
    parts = [
        _activities(activities.c.deal_id == deal_id),
        _stage_changes(stage_changes.c.deal_id == deal_id),
    ]
    return _page(conn, parts, offset, limit)


def contact_timeline(conn: Connection, contact_id: int, offset: int = 0, limit: int = PAGE) -> dict:
    if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
        raise NotFound("contact")
    offset, limit = _check_paging(offset, limit)
    # Activities on deals where they're the main contact now (decision 10).
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    parts = [
        _activities(
            (activities.c.contact_id == contact_id) | activities.c.deal_id.in_(their_deals)
        ),
        _status_changes(status_changes.c.contact_id == contact_id),
    ]
    return _page(conn, parts, offset, limit)


def recent(conn: Connection, limit: int = 10) -> list[dict]:
    """The newest entries across all records (R-DASH-5). Activities count
    once they've happened."""
    now = clock.now()
    parts = [
        (_activities(activities.c.occurred_at <= now), activities.c.occurred_at, activities.c.id),
        (_stage_changes(stage_changes.c.changed_at <= now), stage_changes.c.changed_at, stage_changes.c.id),
        (_status_changes(status_changes.c.changed_at <= now), status_changes.c.changed_at, status_changes.c.id),
    ]
    # Take the newest few of each kind first (using the time indexes), so a
    # large database isn't sorted whole.
    newest = []
    for index, (part, at, row_id) in enumerate(parts):
        top = part.order_by(at.desc(), row_id.desc()).limit(limit).subquery(f"top{index}")
        newest.append(select(top))
    entries = union_all(*newest).subquery("entries")
    stmt = (
        select(entries)
        .order_by(entries.c.at.desc(), entries.c.kind_rank.desc(), entries.c.id.desc())
        .limit(limit)
    )
    return [serialize(row) for row in conn.execute(stmt).mappings()]
