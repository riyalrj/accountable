"""The dashboard figures (spec 3.6, R-DASH-1 to R-DASH-7).

Rows are fetched with date-range filters and grouped here in Python, with no
SQLite date functions, so the same code runs on Postgres later.
"""

from collections import defaultdict
from datetime import date, timedelta
from typing import Iterable

from sqlalchemy import Connection, false, func, select

from backend import clock
from backend.db import activities, contacts, deals, stage_changes
from backend.listing import iso_date, iso_utc
from backend.services import timelines
from backend.stages import FUNNEL_STAGES, OPEN_STAGES, expected

STAGE_INDEX = {stage: i for i, stage in enumerate(FUNNEL_STAGES)}


# Pure functions, tested on their own ------------------------------------


def month_starts(today: date) -> list[date]:
    """The first day of this month and of the 11 before it, oldest first."""
    starts = []
    year, month = today.year, today.month
    for _ in range(12):
        starts.append(date(year, month, 1))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(starts))


def month_end(start: date) -> date:
    if start.month == 12:
        return date(start.year, 12, 31)
    return date(start.year, start.month + 1, 1) - timedelta(days=1)


def monthly_won(won: Iterable[tuple[date, int]], starts: list[date]) -> list[dict]:
    """Revenue and count of Won deals by the month of their close date."""
    totals = {start: [0, 0] for start in starts}
    for close_date, value in won:
        key = close_date.replace(day=1)
        if key in totals:
            totals[key][0] += value
            totals[key][1] += 1
    return [
        {"month": start.strftime("%Y-%m"), "revenue": totals[start][0], "count": totals[start][1]}
        for start in starts
    ]


def furthest_stage(current: str, history: Iterable[tuple[str, str]]) -> int | None:
    """The furthest funnel step a deal reached (decision 4): its current stage
    unless Lost, and every stage in its history, Lost excluded."""
    reached = [current] + [s for pair in history for s in pair]
    indexes = [STAGE_INDEX[s] for s in reached if s in STAGE_INDEX]
    return max(indexes) if indexes else None


def funnel(deals_reached: Iterable[tuple[int | None, int]]) -> list[dict]:
    """Value and count at or past each step, and the share that carried on."""
    values = [0] * len(FUNNEL_STAGES)
    counts = [0] * len(FUNNEL_STAGES)
    for furthest, value in deals_reached:
        if furthest is None:
            continue
        for i in range(furthest + 1):
            values[i] += value
            counts[i] += 1
    steps = []
    for i, stage in enumerate(FUNNEL_STAGES):
        carried = None
        if i + 1 < len(FUNNEL_STAGES) and values[i] > 0:
            carried = values[i + 1] / values[i]
        steps.append(
            {"stage": stage, "value": values[i], "count": counts[i], "carried_on": carried}
        )
    return steps


def win_rate(won: int, lost: int) -> float | None:
    return won / (won + lost) if won + lost else None


def group_follow_ups(items: list[dict], today: date) -> dict:
    """Overdue, Today and Next 7 days, each oldest first."""
    groups: dict[str, list[dict]] = {"overdue": [], "today": [], "week": []}
    for item in items:
        due = date.fromisoformat(item["follow_up_date"])
        if due < today:
            groups["overdue"].append(item)
        elif due == today:
            groups["today"].append(item)
        elif due <= today + timedelta(days=7):
            groups["week"].append(item)
    return groups


# The figures ------------------------------------------------------------


def _open_pipeline(conn: Connection) -> tuple[dict, list[dict]]:
    rows = conn.execute(
        select(
            deals.c.stage,
            func.count().label("n"),
            func.sum(deals.c.value).label("v"),
            func.sum(deals.c.value * deals.c.probability).label("vp"),
        )
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.stage)
    ).all()
    found = {row.stage: row for row in rows}
    stages = []
    for stage in OPEN_STAGES:
        row = found.get(stage)
        stages.append(
            {
                "stage": stage,
                "count": row.n if row else 0,
                "value": int(row.v or 0) if row else 0,
                "expected": expected(int(row.vp or 0)) if row else 0,
            }
        )
    total_vp = sum(int(found[s].vp or 0) for s in found)
    totals = {
        "count": sum(s["count"] for s in stages),
        "value": sum(s["value"] for s in stages),
        "expected": expected(total_vp),
    }
    return totals, stages


def _funnel(conn: Connection, since: date) -> list[dict]:
    created_since = clock.start_of_local_day(since)
    recent_deals = conn.execute(
        select(deals.c.id, deals.c.stage, deals.c.value).where(deals.c.created_at >= created_since)
    ).all()
    history: dict[int, list[tuple[str, str]]] = defaultdict(list)
    ids = select(deals.c.id).where(deals.c.created_at >= created_since)
    for deal_id, from_stage, to_stage in conn.execute(
        select(stage_changes.c.deal_id, stage_changes.c.from_stage, stage_changes.c.to_stage).where(
            stage_changes.c.deal_id.in_(ids)
        )
    ):
        history[deal_id].append((from_stage, to_stage))
    return funnel(
        (furthest_stage(stage, history[deal_id]), value) for deal_id, stage, value in recent_deals
    )


def _follow_ups(conn: Connection, today: date) -> tuple[dict, int]:
    horizon = today + timedelta(days=7)
    stmt = (
        select(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.occurred_at,
            activities.c.contact_id,
            contacts.c.name.label("contact_name"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, contacts.c.id == activities.c.contact_id).outerjoin(
                deals, deals.c.id == activities.c.deal_id
            )
        )
        .where(
            activities.c.done == false(),
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_date <= horizon,
        )
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    )
    items = [
        {
            "id": row["id"],
            "type": row["type"],
            "description": row["description"],
            "follow_up_date": iso_date(row["follow_up_date"]),
            "occurred_at": iso_utc(row["occurred_at"]),
            "contact": {"id": row["contact_id"], "name": row["contact_name"]}
            if row["contact_id"] is not None
            else None,
            "deal": {"id": row["deal_id"], "name": row["deal_name"]}
            if row["deal_id"] is not None
            else None,
        }
        for row in conn.execute(stmt).mappings()
    ]
    later = conn.execute(
        select(func.count()).where(
            activities.c.done == false(),
            activities.c.follow_up_date > horizon,
        )
    ).scalar_one()
    return group_follow_ups(items, today), later


def dashboard(conn: Connection) -> dict:
    today = clock.today()
    starts = month_starts(today)
    first, last = starts[0], month_end(starts[-1])

    won_rows = conn.execute(
        select(deals.c.close_date, deals.c.value).where(
            deals.c.stage == "won", deals.c.close_date >= first, deals.c.close_date <= last
        )
    ).all()
    months = monthly_won(((row.close_date, row.value) for row in won_rows), starts)
    lost_count = conn.execute(
        select(func.count()).where(
            deals.c.stage == "lost", deals.c.close_date >= first, deals.c.close_date <= last
        )
    ).scalar_one()
    won_count = len(won_rows)

    open_totals, stages = _open_pipeline(conn)
    follow_ups, later = _follow_ups(conn, today)
    late = conn.execute(
        select(func.count()).where(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date < today)
    ).scalar_one()

    return {
        "today": today.isoformat(),
        "months": months,
        "year": {
            "revenue": sum(m["revenue"] for m in months),
            "count": sum(m["count"] for m in months),
        },
        "open": open_totals,
        "stages": stages,
        "won_this_month": {"value": months[-1]["revenue"], "count": months[-1]["count"]},
        "win_rate": {"won": won_count, "lost": lost_count, "rate": win_rate(won_count, lost_count)},
        "funnel": _funnel(conn, first),
        "follow_ups": {**follow_ups, "later": later},
        "recent": timelines.recent(conn, 10),
        "alerts": {"overdue": len(follow_ups["overdue"]), "late": late},
    }
