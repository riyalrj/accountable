"""The pipeline board (R-PIPE-1, R-PIPE-3, R-PIPE-6)."""

from datetime import timedelta
from typing import Any

from sqlalchemy import Connection, func, or_, select

from backend import clock
from backend.db import deals
from backend.services import deals as deal_service
from backend.stages import CLOSED_STAGES, OPEN_STAGES, STAGES, expected

# Won and Lost show deals closed in the last 90 days (decision 3).
RECENT_DAYS = 90


def board(conn: Connection) -> dict:
    today = clock.today()
    cutoff = today - timedelta(days=RECENT_DAYS)
    visible = or_(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date >= cutoff)
    stmt = deal_service.deal_select().where(visible).order_by(deals.c.stage, deals.c.position, deals.c.id)
    by_stage: dict[str, list[dict]] = {stage: [] for stage in STAGES}
    for row in conn.execute(stmt).mappings():
        by_stage[row["stage"]].append(deal_service.serialize(row, today))

    hidden_rows = conn.execute(
        select(deals.c.stage, func.count())
        .where(deals.c.stage.in_(CLOSED_STAGES), deals.c.close_date < cutoff)
        .group_by(deals.c.stage)
    ).all()
    hidden = {stage: n for stage, n in hidden_rows}

    columns: list[dict[str, Any]] = []
    for stage in STAGES:
        cards = by_stage[stage]
        columns.append(
            {
                "stage": stage,
                "count": len(cards),
                "value": sum(c["value"] for c in cards),
                "expected": expected(sum(c["value"] * c["probability"] for c in cards)),
                "hidden": hidden.get(stage, 0),
                "cards": cards,
            }
        )
    open_cards = [c for col in columns if col["stage"] in OPEN_STAGES for c in col["cards"]]
    totals = {
        "count": len(open_cards),
        "value": sum(c["value"] for c in open_cards),
        "expected": expected(sum(c["value"] * c["probability"] for c in open_cards)),
    }
    return {"columns": columns, "totals": totals, "today": today.isoformat()}
