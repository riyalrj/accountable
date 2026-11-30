"""Every dashboard figure, series and list, worked out in SQL."""

from datetime import datetime, time, timedelta
from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, case, func, literal, null, select, union_all

from accountable import clock, rules
from accountable.activities import follow_up_flags
from accountable.db import Conn
from accountable.schemas import Dashboard
from accountable.tables import activities, contacts, deals, stage_changes

router = APIRouter(tags=["dashboard"])

FUNNEL_STAGES = (*rules.OPEN_STAGES, "won")


def month_series(connection: Connection, months: list) -> list[dict[str, Any]]:
    """Revenue won, deals won and deals lost in each month, by close date. Empty months are zeros."""
    month = func.strftime("%Y-%m", deals.c.close_date)
    end = rules.add_months(months[-1], 1)
    rows = connection.execute(
        select(
            month.label("month"),
            func.sum(case((deals.c.stage == "won", deals.c.value), else_=0)).label("revenue"),
            func.sum(case((deals.c.stage == "won", 1), else_=0)).label("won"),
            func.sum(case((deals.c.stage == "lost", 1), else_=0)).label("lost"),
        )
        .where(deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date >= months[0], deals.c.close_date < end)
        .group_by(month)
    ).all()
    found = {row.month: row for row in rows}
    series = []
    for first_day in months:
        key = first_day.strftime("%Y-%m")
        row = found.get(key)
        series.append(
            {
                "month": key,
                "revenue": row.revenue if row else 0,
                "won": row.won if row else 0,
                "lost": row.lost if row else 0,
            }
        )
    return series


def open_by_stage(connection: Connection) -> list[dict[str, Any]]:
    rows = {
        row.stage: row
        for row in connection.execute(
            select(
                deals.c.stage,
                func.count().label("count"),
                func.sum(deals.c.value).label("value"),
                func.sum(deals.c.value * deals.c.probability).label("weighted"),
            )
            .where(deals.c.stage.in_(rules.OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }
    return [
        {
            "stage": stage,
            "count": rows[stage].count if stage in rows else 0,
            "value": rows[stage].value if stage in rows else 0,
            "weighted": rows[stage].weighted if stage in rows else 0,
        }
        for stage in rules.OPEN_STAGES
    ]


def funnel(connection: Connection, since: datetime) -> list[dict[str, Any]]:
    """For deals created since then, the value that reached each stage from New to Won.

    A deal's furthest stage is the furthest open stage in its stage history, and it counts at
    every stage up to that one. It counts at Won only if it is Won now.
    """
    open_order = case({stage: index for index, stage in enumerate(rules.OPEN_STAGES)}, value=stage_changes.c.to_stage)
    furthest_open = (
        select(stage_changes.c.deal_id, func.max(open_order).label("reach"))
        .group_by(stage_changes.c.deal_id)
        .subquery("furthest_open")
    )
    reach = case((deals.c.stage == "won", len(rules.OPEN_STAGES)), else_=furthest_open.c.reach)
    values = connection.execute(
        select(
            *(
                func.coalesce(func.sum(case((reach >= index, deals.c.value), else_=0)), 0).label(stage)
                for index, stage in enumerate(FUNNEL_STAGES)
            )
        )
        .select_from(deals.outerjoin(furthest_open, furthest_open.c.deal_id == deals.c.id))
        .where(deals.c.created_at >= since)
    ).one()
    steps = []
    previous = None
    for stage in FUNNEL_STAGES:
        value = getattr(values, stage)
        steps.append(
            {
                "stage": stage,
                "value": value,
                "share_of_previous": None if previous is None else rules.percent(value, previous),
            }
        )
        previous = value
    return steps


def follow_up_list(connection: Connection, *where) -> list[dict[str, Any]]:
    rows = connection.execute(
        select(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.contact_id,
            activities.c.deal_id,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .where(activities.c.done.is_(False), *where)
        .order_by(activities.c.follow_up_date, activities.c.id)
    ).all()
    return [
        {
            "activity_id": row.id,
            "type": row.type,
            "description": row.description,
            "follow_up_date": row.follow_up_date,
            "due_in_days": rules.due_in_days(row.follow_up_date, clock.today()),
            "record": (
                {"kind": "contact", "id": row.contact_id, "name": row.contact_name}
                if row.contact_id
                else {"kind": "deal", "id": row.deal_id, "name": row.deal_name}
            ),
        }
        for row in rows
    ]


def recent(connection: Connection, now: datetime) -> list[dict[str, Any]]:
    """The newest activities and stage changes across everything. Activities dated in the future are left out."""
    activity_part = (
        select(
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
            func.coalesce(contacts.c.name, deals.c.name).label("record_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .where(activities.c.occurred_at <= now)
    )
    change_part = select(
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
        deals.c.name.label("record_name"),
    ).select_from(stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id))
    merged = union_all(activity_part, change_part).subquery("entries")
    rows = connection.execute(
        select(merged)
        .order_by(merged.c.at.desc(), merged.c.id.desc(), merged.c.kind.desc())
        .limit(rules.RECENT_ACTIVITY_COUNT)
    ).all()

    items = []
    for row in rows:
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
            record_kind, record_id = ("contact", row.contact_id) if row.contact_id else ("deal", row.deal_id)
        else:
            item.update(from_stage=row.from_stage, to_stage=row.to_stage)
            record_kind, record_id = "deal", row.deal_id
        item["record"] = {"kind": record_kind, "id": record_id, "name": row.record_name}
        items.append(item)
    return items


@router.get("/dashboard", response_model=Dashboard)
def dashboard(connection: Conn) -> dict[str, Any]:
    today, now = clock.today(), clock.now()
    months = rules.dashboard_months(today)
    series = month_series(connection, months)
    this_month, last_month = series[-1], series[-2]
    won_12m = sum(m["won"] for m in series)
    lost_12m = sum(m["lost"] for m in series)

    stages = open_by_stage(connection)
    open_weighted = sum(s["weighted"] for s in stages)

    return {
        "today": today,
        "revenue_this_month": this_month["revenue"],
        "revenue_last_month": last_month["revenue"],
        "change_pct": rules.change_percent(this_month["revenue"], last_month["revenue"]),
        "won_this_month": this_month["won"],
        "open_value": sum(s["value"] for s in stages),
        "open_count": sum(s["count"] for s in stages),
        "expected": rules.expected_dollars(open_weighted),
        "win_rate": rules.percent(won_12m, won_12m + lost_12m),
        "won_12m": won_12m,
        "lost_12m": lost_12m,
        "months": series,
        "pipeline": [
            {
                "stage": s["stage"],
                "count": s["count"],
                "value": s["value"],
                "expected": rules.expected_dollars(s["weighted"]),
            }
            for s in stages
        ],
        "funnel": funnel(connection, datetime.combine(months[0], time())),
        "follow_ups": {
            "overdue": follow_up_list(connection, activities.c.follow_up_date < today),
            "coming_up": follow_up_list(
                connection,
                activities.c.follow_up_date >= today,
                activities.c.follow_up_date <= today + timedelta(days=rules.FOLLOW_UP_WINDOW_DAYS),
            ),
        },
        "recent": recent(connection, now),
    }
