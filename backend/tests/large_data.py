"""Fills the tests' database with as much data as the app is meant to handle: 500 organizations,
contacts and deals, and 3,000 activities. Run it with `uv run python -m backend.tests.large_data`.
"""

import sys
from datetime import timedelta
from itertools import pairwise

from sqlalchemy import Connection, insert, select

from backend import clock
from backend.commands import replace_everything
from backend.db import Database
from backend.settings import REPO_ROOT, db_path
from backend.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY
from backend.tables import (
    ACTIVITY_TYPES,
    CONTACT_STATUSES,
    activities,
    contacts,
    deals,
    organizations,
    people,
    stage_changes,
)

RECORDS = 500
ACTIVITIES = 3000
INDUSTRIES = ["Retail", "Logistics", "Healthcare", "Construction", "Education", None]
WORDS = ["Harbor", "Summit", "Cedar", "Maple", "Kestrel", "Larkspur", "Tidewater", "Quayside"]


def load(connection: Connection) -> None:
    now = clock.now()
    today = clock.today()

    team = list(connection.scalars(select(people.c.id).order_by(people.c.id)))

    def ago(number: int, days: int) -> str:
        return clock.stamp(now - timedelta(days=number * 7 % days, minutes=number % 600))

    def credit(number: int, added: str) -> dict:
        """Added by one teammate, and changed by none since"""
        by = team[number % len(team)]
        return {"created_at": added, "created_by": by, "updated_at": added, "updated_by": by}

    ids = range(1, RECORDS + 1)
    connection.execute(
        insert(organizations),
        [
            {
                "id": i,
                "name": f"{WORDS[i % 8]} Company {i:03}",
                "website": f"https://company{i}.example",
                "industry": INDUSTRIES[i % 6],
                "notes": None,
                **credit(i, ago(i, 400)),
            }
            for i in ids
        ],
    )
    connection.execute(
        insert(contacts),
        [
            {
                "id": i,
                "name": f"{WORDS[i * 3 % 8]} Person {i:03}",
                "email": f"person{i}@company{i}.example",
                "phone": f"(555) 555-01{i % 100:02}",
                "job_title": "Operations manager" if i % 3 else None,
                "organization_id": i,
                "status": CONTACT_STATUSES[i % 3],
                **credit(i, ago(i, 400)),
            }
            for i in ids
        ],
    )

    places = dict.fromkeys(STAGES, 0)
    added, moved = [], []
    for i in ids:
        stage = STAGES[i % len(STAGES)]
        is_open = stage in OPEN_STAGES
        closes = today + timedelta(days=i * 11 % 120 - 10) if is_open else today - timedelta(days=i)
        added.append(
            {
                "id": i,
                "name": f"{WORDS[i * 5 % 8]} deal {i:03}",
                "organization_id": i,
                "contact_id": i,
                "stage": stage,
                "value": 1000 + i * 7919 % 90000,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": closes.isoformat(),
                "position": places[stage],
                **credit(i, clock.stamp(now - timedelta(days=i + 40))),
            }
        )
        places[stage] += 1
        path = [*OPEN_STAGES[: OPEN_STAGES.index(stage) + 1]] if is_open else [*OPEN_STAGES, stage]
        moved += [
            {
                "deal_id": i,
                "from_stage": before,
                "to_stage": after,
                "changed_at": clock.stamp(now - timedelta(days=i + len(path) - step)),
                "changed_by": team[(i + step) % len(team)],
            }
            for step, (before, after) in enumerate(pairwise(path))
        ]
    connection.execute(insert(deals), added)
    connection.execute(insert(stage_changes), moved)

    connection.execute(
        insert(activities),
        [
            {
                "type": ACTIVITY_TYPES[i % 3],
                "description": f"Talked about the next step, number {i}",
                "contact_id": None if i % 2 else i % RECORDS + 1,
                "deal_id": i % RECORDS + 1 if i % 2 else None,
                "happened_at": ago(i, 365),
                "follow_up_date": (today + timedelta(days=i % 60 - 20)).isoformat()
                if i % 10 == 0
                else None,
                "done": i % 20 == 0,
                **credit(i, ago(i, 365)),
            }
            for i in range(ACTIVITIES)
        ],
    )


def main() -> None:
    path = db_path().resolve()
    if path.is_relative_to(REPO_ROOT / "data"):
        sys.exit("This replaces everything, so ACCOUNTABLE_DB can't be your own data.")
    replace_everything(path, with_sample_data=False)
    database = Database(path)
    try:
        with database.write() as connection:
            load(connection)
    finally:
        database.close()
    print(f"{path} now has {RECORDS} of each record and {ACTIVITIES} activities.")


if __name__ == "__main__":
    main()
