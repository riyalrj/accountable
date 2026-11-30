"""The board: every open deal, plus the deals closed in the last 90 days."""

from typing import Any

from fastapi import APIRouter
from sqlalchemy import func, or_, select
from sqlalchemy.orm import aliased

from accountable import clock, rules
from accountable.db import Conn
from accountable.schemas import Pipeline
from accountable.tables import contacts, deals, organizations

router = APIRouter(tags=["pipeline"])

main_contact = aliased(contacts, name="main_contact")


def on_board(today):
    window = rules.closed_window_start(today)
    return or_(
        deals.c.stage.in_(rules.OPEN_STAGES),
        (deals.c.stage.in_(rules.CLOSED_STAGES) & (deals.c.close_date >= window)),
    )


@router.get("/pipeline", response_model=Pipeline)
def pipeline(connection: Conn) -> dict[str, Any]:
    today = clock.today()
    shown = on_board(today)

    rows = connection.execute(
        select(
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
        .select_from(deals)
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(main_contact, deals.c.contact_id == main_contact.c.id)
        .where(shown)
        .order_by(deals.c.position, deals.c.id)
    ).all()

    totals = {
        row.stage: row
        for row in connection.execute(
            select(
                deals.c.stage,
                func.count().label("count"),
                func.sum(deals.c.value).label("value"),
                func.sum(deals.c.value * deals.c.probability).label("weighted"),
            )
            .where(shown)
            .group_by(deals.c.stage)
        )
    }
    late_count = connection.scalar(
        select(func.count()).where(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < today)
    )

    cards: dict[str, list[dict[str, Any]]] = {stage: [] for stage in rules.STAGE_KEYS}
    for row in rows:
        cards[row.stage].append(
            {
                "id": row.id,
                "name": row.name,
                "organization": {"id": row.organization_id, "name": row.organization_name},
                "contact": {"id": row.contact_id, "name": row.contact_name} if row.contact_id else None,
                "value": row.value,
                "probability": row.probability,
                "close_date": row.close_date,
                "late": rules.is_late(row.stage, row.close_date, today),
            }
        )

    columns: list[dict[str, Any]] = []
    for stage in rules.STAGES:
        total = totals.get(stage.key)
        columns.append(
            {
                "stage": stage.key,
                "count": total.count if total else 0,
                "value": total.value if total else 0,
                "expected": rules.expected_dollars(total.weighted) if total else 0,
                "closed_window_days": None if stage.open else rules.CLOSED_WINDOW_DAYS,
                "deals": cards[stage.key],
            }
        )

    open_columns = [column for column in columns if rules.is_open(column["stage"])]
    open_weighted = sum(totals[s].weighted for s in rules.OPEN_STAGES if s in totals)
    return {
        "open_value": sum(column["value"] for column in open_columns),
        "open_expected": rules.expected_dollars(open_weighted),
        "open_count": sum(column["count"] for column in open_columns),
        "late_count": late_count,
        "columns": columns,
    }
