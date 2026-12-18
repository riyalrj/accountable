"""Everything the dashboard shows, in one response."""

from fastapi import APIRouter
from sqlalchemy import select

from backend import clock, timelines
from backend.db import Db
from backend.figures import expected_revenue, funnel, won_by_month
from backend.records import all_rows
from backend.stages import OPEN_STAGES
from backend.tables import deals, stage_changes

router = APIRouter()

RECENT_ENTRIES = 10


@router.get("/dashboard")
def read_dashboard(db: Db):
    today = clock.today().isoformat()
    deal, change = deals.c, stage_changes.c
    with db.read() as connection:
        every_deal = all_rows(
            connection,
            select(deal.id, deal.stage, deal.value, deal.probability, deal.close_date),
        )
        every_change = all_rows(
            connection, select(change.deal_id, change.from_stage, change.to_stage)
        )
        follow_ups = timelines.follow_ups(connection)
        recent = timelines.latest(connection, RECENT_ENTRIES)

    at_stage = {stage: [d for d in every_deal if d["stage"] == stage] for stage in OPEN_STAGES}
    open_deals = [d for deals_there in at_stage.values() for d in deals_there]
    return {
        "open_pipeline": {"value": total_value(open_deals), "count": len(open_deals)},
        "expected_revenue": expected_revenue(open_deals),
        "months": won_by_month(every_deal, today),
        "stages": [
            {
                "stage": stage,
                "value": total_value(deals_there),
                "expected": expected_revenue(deals_there),
            }
            for stage, deals_there in at_stage.items()
        ],
        "funnel": funnel(every_deal, every_change, today),
        "follow_ups": follow_ups,
        "recent": recent,
    }


def total_value(deals: list[dict]) -> int:
    return sum(deal["value"] for deal in deals)
