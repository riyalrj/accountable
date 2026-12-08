"""Speed on the large dataset (R-PERF-1): 3,000 organizations, 6,000 contacts,
5,000 deals and 50,000 activities. Built once per run."""

import statistics
import time

import pytest
from fastapi.testclient import TestClient

from backend import db, seed
from backend.main import app

TABLE_BUDGET_MS = 100
# The spec sets no figure for these two; 500 ms is the plan's choice.
BOARD_BUDGET_MS = 500

TABLES = {
    "organizations": ["name", "industry", "website", "contacts", "open_deals", "open_value"],
    "contacts": ["name", "status", "organization", "job_title", "email", "phone"],
    "deals": ["name", "organization", "contact", "stage", "value", "probability", "close_date"],
}


@pytest.fixture(scope="module")
def large_file(tmp_path_factory):
    path = tmp_path_factory.mktemp("large") / "large.db"
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("ACCOUNTABLE_DB", str(path))
        counts = seed.load(large=True)
        db.dispose_all()
    assert counts == {"organizations": 3000, "contacts": 6000, "deals": 5000, "activities": 50000}
    return path


@pytest.fixture
def large(large_file, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(large_file))
    with TestClient(app) as client:
        yield client


def median_ms(client, path: str, params: dict | None = None) -> float:
    times = []
    for _ in range(5):
        start = time.perf_counter()
        response = client.get(path, params=params)
        times.append((time.perf_counter() - start) * 1000)
        assert response.status_code == 200, response.text
    return statistics.median(times)


@pytest.mark.parametrize("table", TABLES)
def test_table_search_is_quick(large, table):
    for q in ("an", "Logistics", "zz"):
        assert median_ms(large, f"/api/{table}", {"q": q}) < TABLE_BUDGET_MS, q


@pytest.mark.parametrize("table, sort", [(t, s) for t, sorts in TABLES.items() for s in sorts])
def test_table_sort_and_page_40_are_quick(large, table, sort):
    for direction in ("asc", "desc"):
        params = {"sort": sort, "dir": direction, "page": 40, "size": 25}
        assert median_ms(large, f"/api/{table}", params) < TABLE_BUDGET_MS, (sort, direction)


def test_page_40_has_rows(large):
    response = large.get("/api/contacts", params={"page": 40}).json()
    assert response["total"] == 6000
    assert len(response["items"]) == 25


def test_pipeline_and_dashboard_are_quick(large):
    board = large.get("/api/pipeline").json()
    assert 950 <= board["totals"]["count"] <= 1050
    assert median_ms(large, "/api/pipeline") < BOARD_BUDGET_MS
    assert median_ms(large, "/api/dashboard") < BOARD_BUDGET_MS
