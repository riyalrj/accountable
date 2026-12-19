"""The dashboard's sums, as defined under Figures in docs/spec.md.

The browser works out the board's totals itself, in frontend/src/lib/figures.ts. Both are tested
with the cases in tests/figures_cases.json.
"""

from backend.stages import FUNNEL_STAGES, OPEN_STAGES


def expected_revenue(deals: list[dict]) -> int:
    """Value times probability, rounded once at the end, with halves up."""
    return (sum(deal["value"] * deal["probability"] for deal in deals) + 50) // 100


def last_12_months(today: str) -> list[str]:
    """Months such as 2026-12, oldest first, ending with this one."""
    this_month = int(today[:4]) * 12 + int(today[5:7]) - 1
    return [f"{n // 12:04}-{n % 12 + 1:02}" for n in range(this_month - 11, this_month + 1)]


def won_by_month(deals: list[dict], today: str) -> list[dict]:
    won: dict[str, list[int]] = {month: [] for month in last_12_months(today)}
    for deal in deals:
        if deal["stage"] == "Won" and (month := deal["close_date"][:7]) in won:
            won[month].append(deal["value"])
    return [
        {"month": month, "revenue": sum(values), "deals": len(values)}
        for month, values in won.items()
    ]


def funnel(deals: list[dict], stage_changes: list[dict], today: str) -> list[dict]:
    """The value that reached each stage, for deals open now or closed in the last 12 months."""
    been_at = {deal["id"]: {deal["stage"]} for deal in deals}
    for change in stage_changes:
        been_at[change["deal_id"]] |= {change["from_stage"], change["to_stage"]}

    first_month = last_12_months(today)[0]
    reached = dict.fromkeys(FUNNEL_STAGES, 0)
    for deal in deals:
        if deal["stage"] not in OPEN_STAGES and deal["close_date"][:7] < first_month:
            continue
        if deal["stage"] == "Won":
            furthest = FUNNEL_STAGES.index("Won")
        else:
            # A deal added straight into Lost was never at an open stage, so it counts at New.
            open_stages = been_at[deal["id"]].intersection(OPEN_STAGES)
            furthest = max(map(OPEN_STAGES.index, open_stages), default=0)
        for stage in FUNNEL_STAGES[: furthest + 1]:
            reached[stage] += deal["value"]
    return [{"stage": stage, "value": value} for stage, value in reached.items()]
