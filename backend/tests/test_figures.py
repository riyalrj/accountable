"""The dashboard's sums, on deals made up for the purpose."""

import json
from itertools import pairwise
from pathlib import Path

import pytest

from backend.figures import expected_revenue, funnel, last_12_months, won_by_month

TODAY = "2026-12-18"
CASES = json.loads((Path(__file__).parent / "figures_cases.json").read_text())


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["name"])
def test_expected_revenue_is_rounded_once_with_halves_up(case):
    assert expected_revenue(case["deals"]) == case["total"]["expected"]


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        ("2026-12-18", "2026-01", "2026-12"),
        ("2027-01-01", "2026-02", "2027-01"),
        ("2028-02-29", "2027-03", "2028-02"),
    ],
)
def test_the_last_12_months_include_this_one_and_run_over_a_year_end(today, first, last):
    months = last_12_months(today)
    assert (len(months), months[0], months[-1]) == (12, first, last)
    assert months == sorted(set(months))


def test_a_win_counts_in_the_month_it_closed():
    deals = [
        {"stage": "Won", "value": 100, "close_date": "2026-12-01"},
        {"stage": "Won", "value": 200, "close_date": "2026-11-30"},
        {"stage": "Won", "value": 300, "close_date": "2026-11-01"},
        {"stage": "Won", "value": 400, "close_date": "2026-01-01"},
        {"stage": "Won", "value": 500, "close_date": "2025-12-31"},
        {"stage": "Lost", "value": 600, "close_date": "2026-12-01"},
        {"stage": "Proposal", "value": 700, "close_date": "2026-12-01"},
        {"stage": "New", "value": 800, "close_date": None},
    ]
    won = {
        month["month"]: (month["revenue"], month["deals"]) for month in won_by_month(deals, TODAY)
    }
    assert (won["2026-12"], won["2026-11"], won["2026-01"]) == ((100, 1), (500, 2), (400, 1))
    assert sum(revenue for revenue, _ in won.values()) == 1000


def reached(path: list[str], close_date: str | None = "2026-12-01") -> list[str]:
    """The funnel's stages a deal counts at, after being at each stage in `path`."""
    deal = {"id": 1, "stage": path[-1], "value": 100, "close_date": close_date}
    changes = [
        {"deal_id": 1, "from_stage": before, "to_stage": after} for before, after in pairwise(path)
    ]
    return [step["stage"] for step in funnel([deal], changes, TODAY) if step["value"] == 100]


NEW, QUALIFIED, PROPOSAL, NEGOTIATION = "New", "Qualified", "Proposal", "Negotiation"


@pytest.mark.parametrize(
    ("path", "counts_at"),
    [
        ([NEW], [NEW]),
        ([NEGOTIATION], [NEW, QUALIFIED, PROPOSAL, NEGOTIATION]),
        ([NEW, PROPOSAL], [NEW, QUALIFIED, PROPOSAL]),
        ([NEW, NEGOTIATION, QUALIFIED], [NEW, QUALIFIED, PROPOSAL, NEGOTIATION]),
        ([NEW, "Won"], [NEW, QUALIFIED, PROPOSAL, NEGOTIATION, "Won"]),
        (["Won"], [NEW, QUALIFIED, PROPOSAL, NEGOTIATION, "Won"]),
        ([NEW, "Won", QUALIFIED], [NEW, QUALIFIED]),
        ([NEW, PROPOSAL, "Lost"], [NEW, QUALIFIED, PROPOSAL]),
        (["Lost"], [NEW]),
        (["Won", "Lost"], [NEW]),
    ],
    ids=lambda stages: " to ".join(stages),
)
def test_a_deal_counts_at_every_stage_up_to_the_furthest_it_got_to(path, counts_at):
    assert reached(path) == counts_at


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closed_deals_count_for_the_last_12_months(stage):
    assert reached([NEW, stage], "2026-01-01") != []
    assert reached([NEW, stage], "2025-12-31") == []


def test_open_deals_count_however_old_their_date_is():
    assert reached([NEW], "2024-01-01") == [NEW]
    assert reached([NEW], None) == [NEW]
