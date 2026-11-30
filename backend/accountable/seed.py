"""The sample data and the speed test data, and npm run seed, which resets the database to them.

The same data comes back on every reset: Faker and random.Random use fixed seeds, and
every date is counted from clock.today(), so the data always looks current.
"""

import argparse
import random
import sys
from calendar import monthrange
from datetime import date, datetime, time, timedelta
from typing import Any

from faker import Faker
from sqlalchemy import Connection, Engine, Table

from accountable import clock, rules
from accountable.db import create_tables, get_engine, write_connection
from accountable.tables import ALL_TABLES, activities, contacts, deals, organizations, stage_changes

QUESTION = "This replaces all your data with the sample data. Type yes to continue: "
SEED = 2026

Row = dict[str, Any]
Dataset = dict[Table, list[Row]]

# name, industry, website, notes
ORGANIZATIONS = [
    (
        "Larkspur Software",
        "Software",
        "https://larkspur.example.com",
        "Uses us for their support team. Keen on the reporting add-on.",
    ),
    ("Orrin Analytics", "Software", "orrin-analytics.example.com", None),
    (
        "Stillwater Systems",
        "Software",
        "stillwater.example.com",
        "Two offices, buying decisions made in the head office.",
    ),
    (
        "Northgate Machining",
        "Manufacturing",
        "https://www.northgate.example.com",
        "Three plants. Plant managers buy for their own site.",
    ),
    ("Copperline Tooling", "Manufacturing", "copperline.example.com", None),
    (
        "Calder Health",
        "Healthcare",
        "https://calderhealth.example.org",
        "Regional group of clinics. Procurement runs a yearly review in March.",
    ),
    ("Marlow Clinics", "Healthcare", "marlowclinics.example.org", None),
    ("Birchmont Dental", "Healthcare", "birchmont.example.com", "Small practice, the owner decides."),
    ("Tessaly Retail", "Retail", "https://tessaly.example.com", None),
    ("Arden Outfitters", "Retail", "arden-outfitters.example.com", "Opening four new stores next year."),
    ("Halden Foods", "Retail", "https://haldenfoods.example.com", "Long-standing customer. Renewal due every January."),
    ("Quayside Freight", "Logistics", "quayside.example.net", None),
    ("Brightwater Logistics", "Logistics", "https://brightwater.example.net", "Fleet of about 200 vans."),
    ("Kestrel Credit Union", "Finance", "kestrel.example.org", None),
    ("Ashby & Rowe", "Finance", "https://ashbyrowe.example.com", "Advisory firm. Prefers email to calls."),
]
# Contacts at each organization, in the order above. Three more leads have no organization.
CONTACTS_PER_ORG = [3, 3, 3, 3, 3, 4, 3, 3, 3, 3, 4, 3, 3, 3, 3]
LEADS_WITHOUT_ORG = 3

JOB_TITLES = [
    "Head of Operations",
    "Finance Director",
    "IT Manager",
    "Procurement Lead",
    "Chief Executive",
    "Operations Manager",
    "Practice Manager",
    "Store Operations Lead",
    "Head of Sales",
    "Office Manager",
    "Logistics Coordinator",
    "Chief Financial Officer",
    "Purchasing Manager",
    "Head of IT",
    "Plant Manager",
]

DEAL_NAMES = [
    "Support desk seats",
    "Reporting add-on",
    "Analyst seats",
    "Data warehouse pilot",
    "Platform renewal",
    "Shop floor tablets",
    "Line upgrade",
    "Tool tracking",
    "Maintenance plan",
    "Patient records",
    "Clinic scheduling",
    "Intake forms",
    "Front desk scheduling",
    "Store pilot",
    "Checkout terminals",
    "Loyalty app",
    "Spring store rollout",
    "Web store",
    "Renewal 2027",
    "Warehouse scanners",
    "Route planning seats",
    "Shipment tracking",
    "Fleet tracking",
    "Driver app",
    "Branch kiosk pilot",
    "Lobby kiosks",
    "Advisory retainer",
    "Client portal",
    "Training package",
    "Team licences",
    "Inventory sync",
    "Billing integration",
    "Security review",
    "Second site rollout",
    "Mobile access",
    "Annual support plan",
    "Onboarding package",
    "Audit tools",
    "Self-service portal",
    "Dashboard seats",
    "Field service app",
    "Supplier portal",
    "Backup service",
    "Priority support",
    "Expansion seats",
]

# Stages for the 45 deals: 23 open, 14 won and 8 lost.
DEAL_STAGES = ["new"] * 6 + ["qualified"] * 6 + ["proposal"] * 6 + ["negotiation"] * 5 + ["won"] * 14 + ["lost"] * 8
# One late deal in each open stage, this many days past its close date.
LATE_DAYS = {"new": 2, "qualified": 6, "proposal": 11, "negotiation": 19}
# How many months ago each won and lost deal closed. 0 is this month.
WON_MONTHS_AGO = [0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
LOST_MONTHS_AGO = [0, 1, 2, 4, 6, 8, 9, 11]

DESCRIPTIONS = {
    "call": [
        "Intro call about their current setup",
        "Walked through the pricing",
        "Checked in after the demo",
        "Talked through the contract terms",
        "Agreed next steps for the pilot",
        "Answered questions on onboarding",
        "Call with the finance lead about budget",
        "Demo for the team went well",
        "Chased the signed order form",
        "Discussed timing for the rollout",
    ],
    "email": [
        "Sent the proposal",
        "Sent the updated quote with volume pricing",
        "Shared a case study",
        "Followed up on the trial",
        "Sent the onboarding pack",
        "Asked for the signed order form",
        "Sent the revised pricing",
        "Shared the security answers they asked for",
        "Sent a summary of the call",
        "Introduced our support lead",
    ],
    "note": [
        "Budget confirmed for next quarter",
        "Decision expected next month",
        "Met at the trade show",
        "They want a phased rollout",
        "Legal is reviewing the terms",
        "Competitor is cheaper but slower to set up",
        "New decision maker since the reorganization",
        "Happy with the trial so far",
        "Asked for references",
        "Prefers to talk on Tuesdays",
    ],
}
FOLLOW_UP_DESCRIPTIONS = [
    ("call", "Chase the signed order form"),
    ("email", "Send the revised pricing"),
    ("call", "Check in now the trial has ended"),
    ("call", "Walk through the contract changes"),
    ("email", "Share the case study"),
    ("note", "Draft the renewal proposal"),
    ("call", "Intro call with the finance lead"),
    ("email", "Send the onboarding pack"),
    ("call", "Book the demo for the wider team"),
    ("email", "Send the security questionnaire"),
    ("note", "Prepare the pilot plan"),
]
# Follow-up dates, in days from today: 5 overdue, 6 coming up and 4 further off. Plus 6 done.
OVERDUE_DAYS = [-1, -2, -4, -6, -9]
COMING_UP_DAYS = [0, 1, 2, 3, 5, 7]
LATER_DAYS = [10, 16, 23, 35]
DONE_DAYS = [-3, -8, -14, -20, -27, -33]

CONTACT_ACTIVITIES = 55
DEAL_ACTIVITIES = 74


def _months_ago(today: date, months: int, day: int) -> date:
    year, month = today.year, today.month - months
    while month < 1:
        month += 12
        year -= 1
    return date(year, month, min(day, monthrange(year, month)[1]))


def _at(day: date, rng: random.Random, now: datetime) -> datetime:
    """A working-hours time on that day, never later than now."""
    moment = datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 5, 10, 15, 20, 30, 40, 45, 50])))
    return min(moment, now)


def _slug(name: str) -> str:
    return "".join(ch for ch in name.lower() if ch.isalnum())


def _domain(website: str) -> str:
    host = website.removeprefix("https://").removeprefix("http://").removeprefix("www.")
    return host.split("/")[0]


def _people(fake: Faker, count: int) -> list[tuple[str, str]]:
    seen: set[str] = set()
    people = []
    while len(people) < count:
        first, last = fake.first_name(), fake.last_name()
        if f"{first} {last}" in seen:
            continue
        seen.add(f"{first} {last}")
        people.append((first, last))
    return people


def _phone(rng: random.Random) -> str:
    # 555-01xx numbers are set aside for fiction.
    return f"({rng.randint(201, 989)}) 555-01{rng.randint(0, 99):02d}"


def build_sample_data(today: date, now: datetime) -> Dataset:
    # Each part draws from the same rng in turn, so the order of the calls fixes the data.
    rng = random.Random(SEED)
    fake = Faker("en_US")
    fake.seed_instance(SEED)

    org_rows = _sample_organizations(rng, now)
    contact_rows = _sample_contacts(rng, fake, now)
    deal_rows, change_rows = _sample_deals(rng, today, now, _contacts_by_org(contact_rows))
    _set_contact_statuses(rng, contact_rows, deal_rows)
    activity_rows = _sample_activities(rng, today, now, contact_rows, deal_rows)
    return {
        organizations: org_rows,
        contacts: contact_rows,
        deals: deal_rows,
        stage_changes: change_rows,
        activities: activity_rows,
    }


def _sample_organizations(rng: random.Random, now: datetime) -> list[Row]:
    rows = []
    for index, (name, industry, website, notes) in enumerate(ORGANIZATIONS, start=1):
        created = now - timedelta(days=rng.randint(200, 420), hours=rng.randint(0, 8))
        rows.append(
            {
                "id": index,
                "name": name,
                "website": website,
                "industry": industry,
                "notes": notes,
                "created_at": created,
                "updated_at": created,
            }
        )
    return rows


def _sample_contacts(rng: random.Random, fake: Faker, now: datetime) -> list[Row]:
    """Every contact starts as a lead. _set_contact_statuses sets the rest once the deals are known."""
    people = _people(fake, sum(CONTACTS_PER_ORG) + LEADS_WITHOUT_ORG)
    org_ids = [org_id for org_id, count in enumerate(CONTACTS_PER_ORG, start=1) for _ in range(count)]
    rows = []
    for index, (first, last) in enumerate(people, start=1):
        org_id = org_ids[index - 1] if index <= len(org_ids) else None
        domain = _domain(ORGANIZATIONS[org_id - 1][2]) if org_id else "example.com"
        created = now - timedelta(days=rng.randint(60, 360), hours=rng.randint(0, 8))
        rows.append(
            {
                "id": index,
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{domain}".replace("'", ""),
                "phone": _phone(rng) if rng.random() < 0.85 else None,
                "job_title": rng.choice(JOB_TITLES) if org_id else None,
                "organization_id": org_id,
                "status": "lead",
                "created_at": created,
                "updated_at": created,
            }
        )
    return rows


def _contacts_by_org(contact_rows: list[Row]) -> dict[int, list[int]]:
    by_org: dict[int, list[int]] = {}
    for contact in contact_rows:
        if contact["organization_id"]:
            by_org.setdefault(contact["organization_id"], []).append(contact["id"])
    return by_org


def _sample_deals(
    rng: random.Random, today: date, now: datetime, org_contacts: dict[int, list[int]]
) -> tuple[list[Row], list[Row]]:
    """Deals, each with a stage history that ends at its current stage."""
    deal_rows: list[Row] = []
    change_rows: list[Row] = []
    won_months = iter(WON_MONTHS_AGO)
    lost_months = iter(LOST_MONTHS_AGO)
    late_left = dict(LATE_DAYS)
    positions: dict[str, int] = {}
    hand_set_probability = {3, 16}

    for index, (name, stage) in enumerate(zip(DEAL_NAMES, DEAL_STAGES, strict=True), start=1):
        org_id = (index - 1) % len(ORGANIZATIONS) + 1
        contact_id = rng.choice(org_contacts[org_id]) if (stage == "won" or rng.random() < 0.88) else None
        value = rng.randrange(6000, 96000, 500)

        if stage in rules.OPEN_STAGES:
            close = _open_close_date(rng, today, stage, late_left)
            last_move = _at(today - timedelta(days=rng.randint(1, 30)), rng, now)
        else:
            close = _closed_close_date(rng, today, next(won_months) if stage == "won" else next(lost_months))
            last_move = _at(close, rng, now)

        path = _stage_path(rng, stage)
        moments = _stage_moments(rng, now, path, last_move)
        for previous, step, moment in zip([None, *path[:-1]], path, moments, strict=True):
            change_rows.append({"deal_id": index, "from_stage": previous, "to_stage": step, "changed_at": moment})

        probability = rules.usual_probability(stage)
        if index in hand_set_probability:
            probability = min(95, probability + 10)
        positions[stage] = positions.get(stage, -1) + 1
        deal_rows.append(
            {
                "id": index,
                "name": name,
                "organization_id": org_id,
                "contact_id": contact_id,
                "stage": stage,
                "value": value,
                "probability": probability,
                "close_date": close,
                "position": positions[stage],
                "created_at": moments[0],
                "updated_at": last_move,
            }
        )

    for number, row in enumerate(change_rows, start=1):
        row["id"] = number
    return deal_rows, change_rows


def _open_close_date(rng: random.Random, today: date, stage: str, late_left: dict[str, int]) -> date:
    """A date coming up, or a past one, which makes the deal late, for the first deal at each stage in LATE_DAYS."""
    if stage in late_left:
        return today - timedelta(days=late_left.pop(stage))
    return today + timedelta(days=rng.randint(5, 95))


def _closed_close_date(rng: random.Random, today: date, months_ago: int) -> date:
    day = rng.randint(1, 28)
    if months_ago == 0:
        return today - timedelta(days=min(day % 11, today.day - 1))
    return _months_ago(today, months_ago, day)


def _stage_path(rng: random.Random, stage: str) -> list[str]:
    """The stages a deal went through to reach its stage: from New, or from Qualified for a few."""
    if stage == "lost":
        reached = rng.choice(rules.OPEN_STAGES)
        path = list(rules.OPEN_STAGES[: rules.STAGE_ORDER[reached] + 1]) + ["lost"]
    else:
        path = list(rules.STAGE_KEYS[: rules.STAGE_ORDER[stage] + 1])
    if len(path) > 2 and rng.random() < 0.25:
        path = path[1:]
    return path


def _stage_moments(rng: random.Random, now: datetime, path: list[str], last_move: datetime) -> list[datetime]:
    """When the deal reached each stage on its path, 4 to 18 days apart, ending at last_move."""
    moments = [last_move]
    for _ in path[1:]:
        moments.insert(0, _at(moments[0].date() - timedelta(days=rng.randint(4, 18)), rng, now))
    return moments


def _set_contact_statuses(rng: random.Random, contact_rows: list[Row], deal_rows: list[Row]) -> None:
    """Every won deal's main contact is a customer, then 18 customers and 12 qualified in all."""
    customers = {d["contact_id"] for d in deal_rows if d["stage"] == "won" and d["contact_id"]}
    with_org = [c["id"] for c in contact_rows if c["organization_id"]]
    others = [cid for cid in with_org if cid not in customers]
    rng.shuffle(others)
    while len(customers) < 18:
        customers.add(others.pop())
    qualified = set(others[:12])
    for contact in contact_rows:
        if contact["id"] in customers:
            contact["status"] = "customer"
        elif contact["id"] in qualified:
            contact["status"] = "qualified"


def _sample_activities(
    rng: random.Random, today: date, now: datetime, contact_rows: list[Row], deal_rows: list[Row]
) -> list[Row]:
    """Activities on contacts and on deals, then follow-ups on open deals and on contacts."""
    rows: list[Row] = []

    def add(
        kind: str,
        record_id: int,
        type_: str,
        text: str,
        when: datetime,
        follow_up: date | None = None,
        done: bool = False,
    ) -> None:
        rows.append(
            {
                "id": len(rows) + 1,
                "type": type_,
                "contact_id": record_id if kind == "contact" else None,
                "deal_id": record_id if kind == "deal" else None,
                "description": text,
                "occurred_at": when,
                "follow_up_date": follow_up,
                "done": done,
                "created_at": when,
                "updated_at": when,
            }
        )

    for _ in range(CONTACT_ACTIVITIES):
        contact = rng.choice(contact_rows)
        type_ = rng.choice(rules.ACTIVITY_TYPES)
        when = _at(today - timedelta(days=rng.randint(0, 120)), rng, now)
        add("contact", contact["id"], type_, rng.choice(DESCRIPTIONS[type_]), when)

    for _ in range(DEAL_ACTIVITIES):
        deal = rng.choice(deal_rows)
        type_ = rng.choice(rules.ACTIVITY_TYPES)
        start = deal["created_at"]
        end = now if deal["stage"] in rules.OPEN_STAGES else min(now, datetime.combine(deal["close_date"], time(18)))
        # One draw whatever the span, so the data that follows doesn't depend on the time of day.
        day = (start + (end - start) * rng.random()).date()
        when = max(_at(day, rng, now), start.replace(second=0, microsecond=0))
        add("deal", deal["id"], type_, rng.choice(DESCRIPTIONS[type_]), min(when, now))

    open_deals = [d for d in deal_rows if d["stage"] in rules.OPEN_STAGES]
    follow_up_days = [(d, False) for d in OVERDUE_DAYS + COMING_UP_DAYS + LATER_DAYS] + [(d, True) for d in DONE_DAYS]
    for number, (days, done) in enumerate(follow_up_days):
        type_, text = FOLLOW_UP_DESCRIPTIONS[number % len(FOLLOW_UP_DESCRIPTIONS)]
        due = today + timedelta(days=days)
        when = _at(min(due, today) - timedelta(days=rng.randint(2, 9)), rng, now)
        if number % 3 == 2:
            add("contact", rng.choice(contact_rows)["id"], type_, text, when, due, done)
        else:
            deal = rng.choice(open_deals)
            add("deal", deal["id"], type_, text, max(when, deal["created_at"]), due, done)
    return rows


# The speed test data from concern 7.
SPEED_ORGANIZATIONS = 500
SPEED_CONTACTS_PER_ORG = 3
SPEED_DEALS = 1000
SPEED_OPEN_SHARE = 0.4
SPEED_ACTIVITIES = 2000
# One contact is the main contact on this many deals, so their timeline is the busiest.
SPEED_BUSY_CONTACT_DEALS = 30
SPEED_BUSY_DEAL_ACTIVITIES = 150
INDUSTRIES = ["Software", "Manufacturing", "Healthcare", "Retail", "Logistics", "Finance"]


def build_speed_test_data(today: date, now: datetime) -> Dataset:
    rng = random.Random(SEED + 1)
    fake = Faker("en_US")
    fake.seed_instance(SEED + 1)

    org_rows = []
    for index in range(1, SPEED_ORGANIZATIONS + 1):
        name = f"{fake.company()} {index}"
        created = now - timedelta(days=rng.randint(30, 700))
        org_rows.append(
            {
                "id": index,
                "name": name,
                "website": f"{_slug(name)}.example.com",
                "industry": INDUSTRIES[index % len(INDUSTRIES)],
                "notes": None,
                "created_at": created,
                "updated_at": created,
            }
        )

    contact_rows = []
    for index in range(1, SPEED_ORGANIZATIONS * SPEED_CONTACTS_PER_ORG + 1):
        first, last = fake.first_name(), fake.last_name()
        org_id = (index - 1) // SPEED_CONTACTS_PER_ORG + 1
        created = now - timedelta(days=rng.randint(10, 600))
        contact_rows.append(
            {
                "id": index,
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}{index}@example.com",
                "phone": _phone(rng),
                "job_title": rng.choice(JOB_TITLES),
                "organization_id": org_id,
                "status": rng.choice(rules.CONTACT_STATUSES),
                "created_at": created,
                "updated_at": created,
            }
        )

    deal_rows = []
    change_rows = []
    positions: dict[str, int] = {}
    for index in range(1, SPEED_DEALS + 1):
        if index <= SPEED_BUSY_CONTACT_DEALS:
            org_id, contact_id = 1, 1
        else:
            org_id = rng.randint(1, SPEED_ORGANIZATIONS)
            contact_id = (org_id - 1) * SPEED_CONTACTS_PER_ORG + rng.randint(1, SPEED_CONTACTS_PER_ORG)
        if rng.random() < SPEED_OPEN_SHARE:
            stage = rng.choice(rules.OPEN_STAGES)
            close = today + timedelta(days=rng.randint(-20, 120))
        else:
            stage = "won" if rng.random() < 0.6 else "lost"
            close = today - timedelta(days=rng.randint(0, 400))
        created = datetime.combine(min(close, today) - timedelta(days=rng.randint(20, 120)), time(10))
        path = (
            list(rules.STAGE_KEYS[: rules.STAGE_ORDER[stage] + 1]) if stage != "lost" else ["new", "qualified", "lost"]
        )
        previous = None
        for step_number, step in enumerate(path):
            change_rows.append(
                {
                    "id": len(change_rows) + 1,
                    "deal_id": index,
                    "from_stage": previous,
                    "to_stage": step,
                    "changed_at": min(created + timedelta(days=5 * step_number), now),
                }
            )
            previous = step
        positions[stage] = positions.get(stage, -1) + 1
        deal_rows.append(
            {
                "id": index,
                "name": f"{fake.catch_phrase()} {index}",
                "organization_id": org_id,
                "contact_id": contact_id,
                "stage": stage,
                "value": rng.randrange(1000, 150000, 500),
                "probability": rules.usual_probability(stage),
                "close_date": close,
                "position": positions[stage],
                "created_at": created,
                "updated_at": created,
            }
        )

    activity_rows = []
    for index in range(1, SPEED_ACTIVITIES + 1):
        type_ = rng.choice(rules.ACTIVITY_TYPES)
        if index <= SPEED_BUSY_DEAL_ACTIVITIES:
            contact_id, deal_id = None, 1
        elif rng.random() < 0.5:
            contact_id, deal_id = rng.randint(1, len(contact_rows)), None
        else:
            contact_id, deal_id = None, rng.randint(1, SPEED_DEALS)
        when = _at(today - timedelta(days=rng.randint(0, 300)), rng, now)
        follow_up = today + timedelta(days=rng.randint(-30, 30)) if rng.random() < 0.15 else None
        activity_rows.append(
            {
                "id": index,
                "type": type_,
                "contact_id": contact_id,
                "deal_id": deal_id,
                "description": rng.choice(DESCRIPTIONS[type_]),
                "occurred_at": when,
                "follow_up_date": follow_up,
                "done": rng.random() < 0.3,
                "created_at": when,
                "updated_at": when,
            }
        )

    return {
        organizations: org_rows,
        contacts: contact_rows,
        deals: deal_rows,
        stage_changes: change_rows,
        activities: activity_rows,
    }


def fill(connection: Connection, speed_test_data: bool = False) -> None:
    """Adds the sample data (or the speed test data) to empty tables."""
    build = build_speed_test_data if speed_test_data else build_sample_data
    data = build(clock.today(), clock.now())
    for table in ALL_TABLES:
        rows = data[table]
        if rows:
            connection.execute(table.insert(), rows)


def reset(engine: Engine | None = None, speed_test_data: bool = False) -> None:
    """Deletes every row and fills the tables again, all in one transaction."""
    with write_connection(engine or get_engine()) as connection, connection.begin():
        create_tables(connection)
        for table in reversed(ALL_TABLES):
            connection.execute(table.delete())
        fill(connection, speed_test_data)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="npm run seed", description="Reset the data to the sample data.")
    parser.add_argument("--yes", action="store_true", help="reset without asking first")
    parser.add_argument("--speed-test-data", action="store_true", help="use the larger data set the speed tests use")
    args = parser.parse_args(argv)

    if not args.yes:
        try:
            answer = input(QUESTION)
        except EOFError:
            answer = ""
        if answer.strip() != "yes":
            print("Cancelled. Nothing was changed.")
            return 0

    reset(speed_test_data=args.speed_test_data)
    if args.speed_test_data:
        print("The database now holds the speed test data.")
    else:
        print("Done. The sample data is back. Refresh the browser to see it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
