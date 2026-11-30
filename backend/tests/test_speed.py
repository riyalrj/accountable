"""Every API call answers within 200 ms with the speed test data from concern 7."""

import statistics
import time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable import db, seed
from accountable.main import app
from accountable.tables import activities, deals, stage_changes

LIMIT_MS = 200
RUNS = 5


def median_ms(client: TestClient, path: str, params: dict | None = None) -> float:
    response = client.get(path, params=params)  # warm-up
    assert response.status_code == 200, response.text
    timings = []
    for _ in range(RUNS):
        start = time.perf_counter()
        client.get(path, params=params)
        timings.append((time.perf_counter() - start) * 1000)
    return statistics.median(timings)


@pytest.fixture
def speed_client(db_file):
    seed.reset(speed_test_data=True)
    with TestClient(app) as client:
        yield client


def busiest_contact_and_deal() -> tuple[int, int]:
    with db.get_engine().connect() as connection:
        deal_id = connection.execute(
            select(activities.c.deal_id)
            .where(activities.c.deal_id.is_not(None))
            .group_by(activities.c.deal_id)
            .order_by(func.count().desc())
            .limit(1)
        ).scalar_one()
        contact_id = connection.execute(
            select(deals.c.contact_id)
            .select_from(deals.join(stage_changes, stage_changes.c.deal_id == deals.c.id))
            .where(deals.c.contact_id.is_not(None))
            .group_by(deals.c.contact_id)
            .order_by(func.count().desc())
            .limit(1)
        ).scalar_one()
    return contact_id, deal_id


def test_every_call_is_under_200_ms(speed_client):
    contact_id, deal_id = busiest_contact_and_deal()
    calls = {
        "organizations": ("/api/organizations", {"q": "a", "sort": "open_value", "order": "desc", "page": 3}),
        "contacts": ("/api/contacts", {"q": "an", "sort": "organization", "page": 3}),
        "deals": ("/api/deals", {"q": "e", "sort": "stage", "order": "desc", "page": 3}),
        "pipeline": ("/api/pipeline", None),
        "dashboard": ("/api/dashboard", None),
        "contact timeline": (f"/api/contacts/{contact_id}/timeline", None),
        "deal timeline": (f"/api/deals/{deal_id}/timeline", None),
        "organization page": ("/api/organizations/1", None),
        "deal page": (f"/api/deals/{deal_id}", None),
    }
    timings = {name: median_ms(speed_client, path, params) for name, (path, params) in calls.items()}
    print("\nMedian times (ms): " + ", ".join(f"{name} {ms:.1f}" for name, ms in timings.items()))
    slow = {name: round(ms, 1) for name, ms in timings.items() if ms >= LIMIT_MS}
    assert not slow, f"Slower than {LIMIT_MS} ms: {slow}"


def test_the_pipeline_shows_every_open_deal(speed_client):
    body = speed_client.get("/api/pipeline").json()
    with db.get_engine().connect() as connection:
        open_deals = connection.scalar(
            select(func.count()).where(deals.c.stage.in_(("new", "qualified", "proposal", "negotiation")))
        )
    assert body["open_count"] == open_deals
    assert sum(len(c["deals"]) for c in body["columns"][:4]) == open_deals
