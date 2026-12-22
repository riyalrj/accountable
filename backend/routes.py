"""Everything under /api. Each module with routes there has a `router`, listed here.

app.py refuses any request under /api from someone who isn't signed in. Every route here but /me also
needs them to have given their name, because there'd be nobody to credit.
"""

from fastapi import APIRouter, Depends

from backend import activities, contacts, dashboard, deals, organizations, people, search
from backend.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY

named = APIRouter(dependencies=[Depends(people.me)])


@named.get("/stages")
def list_stages():
    return [
        {"name": stage, "probability": USUAL_PROBABILITY[stage], "open": stage in OPEN_STAGES}
        for stage in STAGES
    ]


for section in (organizations, contacts, deals, activities, dashboard, search):
    named.include_router(section.router)

api = APIRouter(prefix="/api")
api.include_router(named)
api.include_router(people.router)
