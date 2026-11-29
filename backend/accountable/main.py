"""The FastAPI app. Every route lives under /api."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from accountable import activities, clock, contacts, dashboard, deals, errors, organizations, pipeline, rules, seed, timeline
from accountable.db import create_tables, get_engine, tables_exist, write_connection


def prepare_database() -> bool:
    """Creates the tables, and fills them with the sample data when the database is new.
    Returns True when it was new."""
    with write_connection(get_engine()) as connection:
        with connection.begin():
            new = not tables_exist(connection)
            create_tables(connection)
            if new:
                seed.fill(connection)
    return new


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    prepare_database()
    yield


api = APIRouter(prefix="/api")


@api.get("/meta")
def meta() -> dict:
    """Today's date and the stages, so the frontend never keeps its own copy of the rules."""
    today = clock.today()
    return {
        "today": today.isoformat(),
        "stages": [
            {"key": s.key, "name": s.name, "probability": s.probability, "open": s.open}
            for s in rules.STAGES
        ],
        "new_deal": {
            "stage": rules.NEW_DEAL_STAGE,
            "probability": rules.usual_probability(rules.NEW_DEAL_STAGE),
            "close_date": rules.new_deal_close_date(today).isoformat(),
        },
    }


api.include_router(organizations.router)
api.include_router(contacts.router)
api.include_router(deals.router)
api.include_router(activities.router)
api.include_router(timeline.router)
api.include_router(pipeline.router)
api.include_router(dashboard.router)

app = FastAPI(title="Accountable", lifespan=lifespan)
app.include_router(api)
errors.install(app)
