"""Sample data (spec 3.10) and the large speed dataset (R-PERF-1).

    uv run python -m backend.seed           replace all data with the sample data
    uv run python -m backend.seed --large   load the speed dataset (tests only)

The data comes from a fixed random seed, so every load looks the same apart
from the dates, which count back and forward from the day it's loaded.
Loading clears and refills the tables in one transaction, so it works while
the app is running (R-RUN-5); the database file is never deleted.
"""

import random
import sys
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, Table, delete, insert

from backend import clock, db
from backend.db import activities, contacts, deals, organizations, stage_changes, status_changes
from backend.stages import OPEN_STAGES, PROBABILITY

SEED = 20261208

ORGANIZATIONS = [
    # name, short name for deals, industry, website, notes
    (
        "Northwind Logistics",
        "Northwind",
        "Logistics",
        "www.northwindlogistics.com",
        "Runs 40 trucks across three states. Renewal is due each December.",
    ),
    ("Tidewater Freight", "Tidewater", "Logistics", "www.tidewaterfreight.com", None),
    (
        "Harbor Line Couriers",
        "Harbor Line",
        "Logistics",
        "www.harborlinecouriers.com",
        "Same-day courier work in the city. Very price-sensitive.",
    ),
    (
        "Bramble Health",
        "Bramble Health",
        "Healthcare",
        "www.bramblehealth.com",
        "Four clinics. Moving off paper records this year.",
    ),
    ("Cobalt Clinics", "Cobalt", "Healthcare", "www.cobaltclinics.com", None),
    ("Meadowvale Care Homes", "Meadowvale", "Healthcare", "www.meadowvalecare.com", None),
    (
        "Silverpine Dental",
        "Silverpine",
        "Healthcare",
        "www.silverpinedental.com",
        "Two practices, a third opening in the spring.",
    ),
    (
        "Kestrel Manufacturing",
        "Kestrel",
        "Manufacturing",
        "www.kestrelmfg.com",
        "Three production lines. The plant manager signs off anything over $50,000.",
    ),
    ("Marlow Textiles", "Marlow", "Manufacturing", "www.marlowtextiles.com", None),
    ("Ashgrove Plastics", "Ashgrove", "Manufacturing", "www.ashgroveplastics.com", None),
    (
        "Calder Foods",
        "Calder Foods",
        "Manufacturing",
        "www.calderfoods.com",
        "Bakery and ready meals for regional grocers.",
    ),
    (
        "Oakline Retail",
        "Oakline",
        "Retail",
        "www.oaklineretail.com",
        "Twelve stores. Head office makes the buying decisions.",
    ),
    ("Copperleaf Outfitters", "Copperleaf", "Retail", "www.copperleafoutfitters.com", None),
    (
        "Juniper Bank",
        "Juniper Bank",
        "Financial services",
        "www.juniperbank.com",
        "Long procurement process. Security review takes about six weeks.",
    ),
    ("Fernway Credit Union", "Fernway", "Financial services", "www.fernwaycu.org", None),
    ("Brightwater Insurance", "Brightwater", "Financial services", "www.brightwaterinsurance.com", None),
    (
        "Pinecrest Schools",
        "Pinecrest",
        "Education",
        "www.pinecrestschools.org",
        "District of nine schools. Budget is set in June.",
    ),
    ("Lumen Academy", "Lumen Academy", "Education", "www.lumenacademy.org", None),
    (
        "Saltmarsh Hotels",
        "Saltmarsh",
        "Hospitality",
        "www.saltmarshhotels.com",
        "Three coastal hotels with spas. Busy season is summer, so rollouts happen in winter.",
    ),
    ("Larkspur Inns", "Larkspur", "Hospitality", "www.larkspurinns.com", None),
    ("Ironbridge Construction", "Ironbridge", "Construction", "www.ironbridgeconstruction.com", None),
    (
        "Granite Ridge Builders",
        "Granite Ridge",
        "Construction",
        "www.graniteridgebuilders.com",
        "Residential builder. Site managers work mostly from phones.",
    ),
    ("Westbrook Legal", "Westbrook", "Legal", "www.westbrooklegal.com", None),
    (
        "Hollis & Pike LLP",
        "Hollis & Pike",
        "Legal",
        "www.hollispike.com",
        "Partners decide together at the monthly meeting.",
    ),
]

PEOPLE = [
    "Priya Shah",
    "Elena Ruiz",
    "Marcus Bell",
    "Grace Park",
    "Noah Fischer",
    "Owen Hughes",
    "Liam O'Connor",
    "Sofia Marchetti",
    "Lucas Silva",
    "Aisha Rahman",
    "Ben Carter",
    "Tom Okafor",
    "Mei Tanaka",
    "James Whitaker",
    "Ravi Menon",
    "Zoe Adams",
    "Hannah Lindqvist",
    "Chloe Dubois",
    "David Cho",
    "Ana Kovac",
    "Daniel Reyes",
    "Fatima Haddad",
    "Samuel Osei",
    "Isabel Moreno",
    "Henry Walsh",
    "Nadia Petrova",
    "Oliver Grant",
    "Yuki Sato",
    "Maya Patel",
    "Ethan Brooks",
    "Leah Goldberg",
    "Carlos Mendes",
    "Ingrid Larsen",
    "Kwame Asante",
    "Rosa Delgado",
    "Victor Nguyen",
    "Emily Foster",
    "Arjun Kapoor",
    "Clara Weber",
    "Patrick Doyle",
    "Amara Nwosu",
    "Felix Braun",
    "Julia Rossi",
    "Hugo Laurent",
    "Sara Lindgren",
    "Matteo Bianchi",
    "Nina Novak",
    "George Ellis",
    "Lucia Ferreira",
    "Adam Kowalski",
    "Tara Quinn",
    "Omar Farouk",
    "Freya Jensen",
    "Diego Alvarez",
    "Ruth Abebe",
    "Kenji Mori",
    "Alice Turner",
    "Ivan Horvat",
    "Layla Hassan",
    "Robert Hale",
    "Eva Schmidt",
    "Marco Conti",
    "Jasmine Lee",
    "Paul Mercer",
    "Helen Byrne",
    "Tariq Aziz",
    "Martina Gruber",
    "Simon Clarke",
    "Anika Roy",
    "Theo Martin",
]

JOB_TITLES = [
    "Operations Director",
    "IT Manager",
    "Finance Director",
    "Head of Procurement",
    "Chief Operating Officer",
    "Office Manager",
    "Practice Manager",
    "Head of IT",
    "Project Manager",
    "Purchasing Lead",
    "General Manager",
    "Head of Finance",
    "Systems Administrator",
    "Managing Partner",
    "Principal",
    "Store Operations Lead",
    "Facilities Manager",
    "Compliance Officer",
]

FREELANCE_TITLES = [
    "Independent consultant",
    "Freelance IT advisor",
    "Interim operations manager",
    "Procurement consultant",
    "Freelance project manager",
]

PRODUCTS = [
    "renewal",
    "fleet tracking",
    "records",
    "scheduling",
    "patient reminders",
    "line upgrade",
    "supplier portal",
    "loyalty cards",
    "audit trail",
    "loan desk",
    "e-signing",
    "grading",
    "district licenses",
    "spa bookings",
    "site reports",
    "document vault",
    "recipe costing",
    "dock scheduling",
    "route planning",
    "pricing tool",
    "maintenance app",
    "analytics",
    "onboarding",
    "expansion",
    "rollout",
    "staff portal",
    "inventory sync",
    "payroll export",
    "compliance pack",
    "booking engine",
    "field service app",
    "quality checks",
    "client portal",
    "time tracking",
    "reporting suite",
    "training module",
    "mobile app",
    "data migration",
    "second site",
    "annual licenses",
]

DESCRIPTIONS = {
    "call": [
        "Called to walk through the proposal.",
        "Discussed the rollout timeline for the second site.",
        "Checked in on the pilot. Feedback is good so far.",
        "Went through pricing for the extra seats.",
        "They asked for a reference customer in their industry.",
        "Confirmed the budget is approved for next quarter.",
        "Talked through the data migration plan.",
        "Answered questions about the support hours.",
        "Intro call. They're outgrowing their spreadsheets.",
        "Reviewed the trial results with the team lead.",
    ],
    "email": [
        "Sent the revised quote.",
        "Chased the sample site report.",
        "Sent the security questionnaire answers.",
        "Shared the case study from a similar customer.",
        "Sent the contract draft for review.",
        "Followed up on the open questions from the demo.",
        "Sent the onboarding plan and timeline.",
        "Sent pricing for the annual plan.",
        "Shared the product roadmap slides.",
        "Sent the meeting notes and next steps.",
    ],
    "note": [
        "Decision maker is the finance director.",
        "They're comparing us with two other vendors.",
        "Budget resets in January.",
        "Pilot covers two sites before a full rollout.",
        "Procurement needs three quotes.",
        "Main concern is training time for staff.",
        "Prefers email over calls.",
        "Contract renews automatically unless cancelled.",
        "Met at the regional trade show.",
        "IT wants the hosting details in writing.",
    ],
}

# Follow-ups that aren't done yet: (days from today, type, description).
OPEN_FOLLOW_UPS = {
    "overdue": [
        (-7, "call", "Call about the pilot results"),
        (-5, "email", "Send the revised quote with line 3 added"),
        (-4, "email", "Answer the security questionnaire"),
        (-1, "call", "Check the budget sign-off"),
    ],
    "today": [(0, "call", "Book a demo for the teaching staff")],
    "week": [
        (2, "email", "Send the contract draft"),
        (3, "call", "Ask for a reference customer"),
        (5, "email", "Confirm the start date for the stores"),
        (6, "note", "Share the onboarding plan"),
        (7, "call", "Check in after the trial week"),
    ],
    "later": [
        (12, "call", "Review the second-site quote"),
        (19, "email", "Plan the renewal call"),
        (26, "email", "Send the year-end usage report"),
    ],
}

# The newest few entries, so recent activity looks current.
RECENT = [
    (0, 9 * 60 + 12, "call", "Agreed the renewal terms. Legal review next."),
    (-1, 14 * 60 + 15, "email", "Sent the revised quote for line 3."),
    (-1, 11 * 60 + 30, "note", "IT wants the hosting details in writing."),
    (-2, 15 * 60 + 20, "call", "Teachers want a demo before term ends."),
]


class Dates:
    """Dates and times relative to the day the data is loaded."""

    def __init__(self) -> None:
        self.today = clock.today()
        self.now = clock.now()
        self.now_local = self.now.replace(tzinfo=UTC).astimezone().replace(tzinfo=None)
        self.midnight = datetime.combine(self.today, time())

    def day(self, offset: int) -> date:
        return self.today + timedelta(days=offset)

    def at(self, offset: int, minutes: int) -> datetime:
        """A local time on a day, as naive UTC, never later than now."""
        local = datetime.combine(self.day(offset), time()) + timedelta(minutes=minutes)
        latest = max(self.midnight, self.now_local - timedelta(minutes=2))
        local = min(local, latest)
        return clock.local_to_utc(local)


def clear(conn: Connection) -> None:
    for table in db.ALL_TABLES_CHILDREN_FIRST:
        conn.execute(delete(table))


def _insert(conn: Connection, table: Table, rows: list[dict]) -> list[int]:
    """Insert rows in batches, returning their new ids in order."""
    if not rows:
        return []
    stmt = insert(table).returning(table.c.id, sort_by_parameter_order=True)
    return list(conn.execute(stmt, rows).scalars())


def _work_minutes(rng: random.Random) -> int:
    return rng.randint(8 * 60 + 30, 17 * 60 + 30)


def _path_changes(path: list[str], start: int, end: int, d: Dates, rng: random.Random):
    """Stage changes along a path, spread from start to end (days from today),
    the last one on the end day. Returns (from, to, changed_at) in order."""
    changes = []
    steps = len(path) - 1
    previous = None
    for j in range(1, steps + 1):
        offset = start + round(j * (end - start) / steps)
        when = d.at(offset, _work_minutes(rng))
        if previous is not None and when <= previous:
            when = min(previous + timedelta(minutes=7), d.now)
        changes.append((path[j - 1], path[j], when))
        previous = when
    return changes


def _won_offsets(rng: random.Random) -> list[int]:
    """Close dates of won deals, newest (today) first. Gaps of 11 to 24 days,
    shorter lately, give one to three wins in every calendar month."""
    offsets = [0]
    count = 24
    for i in range(1, count):
        gap = round(11 + (i / (count - 1)) * 11 + rng.uniform(-1.5, 1.5))
        offsets.append(offsets[-1] - max(11, min(24, gap)))
    return offsets


def _sample_orgs(d: Dates, rng: random.Random) -> list[dict]:
    orgs = []
    for name, short, industry, website, notes in ORGANIZATIONS:
        created = d.at(-rng.randint(300, 420), _work_minutes(rng))
        orgs.append(
            {
                "name": name,
                "short": short,
                "industry": industry,
                "website": website,
                "notes": notes,
                "created_at": created,
                "updated_at": created,
            }
        )
    return orgs


def _sample_people(d: Dates, rng: random.Random, orgs: list[dict]) -> list[dict]:
    """Two or three contacts at each organization, then the freelancers."""
    per_org = [2] * len(orgs)
    for index in rng.sample(range(len(orgs)), 17):
        per_org[index] += 1
    people: list[dict] = []
    person = 0
    areas = [212, 312, 415, 512, 617, 720]
    for org_index, n in enumerate(per_org):
        domain = orgs[org_index]["website"].removeprefix("www.")
        for _ in range(n):
            name = PEOPLE[person]
            first, last = name.split(" ", 1)
            people.append(
                {
                    "name": name,
                    "org": org_index,
                    "job_title": rng.choice(JOB_TITLES),
                    "email": f"{first}.{last}@{domain}".lower().replace("'", ""),
                    "phone": f"({rng.choice(areas)}) 555-01{person:02d}",
                }
            )
            person += 1
    for title in FREELANCE_TITLES:
        name = PEOPLE[person]
        first, last = name.split(" ", 1)
        people.append(
            {
                "name": name,
                "org": None,
                "job_title": title,
                "email": f"{first}@{last}consulting.com".lower().replace("'", ""),
                "phone": f"({rng.choice(areas)}) 555-01{person:02d}",
            }
        )
        person += 1
    for p in people:
        created = d.at(-rng.randint(60, 400), _work_minutes(rng))
        p["created_at"] = created
        p["updated_at"] = created
        p["status"] = "lead"
    return people


def _round_value(value: float) -> int:
    return int(max(5_000, min(150_000, round(value / 1000) * 1000)))


def _won_deals(rng: random.Random, orgs: list[dict], contacts_by_org: dict[int, list[int]]) -> list[dict]:
    deals = []
    won_contacts: set[int] = set()
    for i, close in enumerate(_won_offsets(rng)):
        org_index = rng.randrange(len(orgs))
        choices = [c for c in contacts_by_org[org_index] if c not in won_contacts]
        contact = rng.choice(choices or contacts_by_org[org_index])
        won_contacts.add(contact)
        recency = 1 - i / 24
        value = _round_value(rng.uniform(15_000, 55_000) + 70_000 * recency * rng.uniform(0.5, 1.2))
        created = close - rng.randint(35, 100)
        path = ["new", "qualified", "proposal", "negotiation", "won"]
        if rng.random() < 0.2:
            path.remove("qualified")
        deals.append(
            {
                "org": org_index,
                "contact": contact,
                "stage": "won",
                "value": value,
                "probability": 100,
                "close": close,
                "created": created,
                "path": path,
            }
        )
    return deals


def _lost_deals(rng: random.Random, orgs: list[dict], contacts_by_org: dict[int, list[int]]) -> list[dict]:
    deals = []
    lost = [(-6, 0), (-19, 2), (-37, 3), (-64, 1), (-98, 2), (-140, 1), (-185, 3), (-240, 0), (-300, 2)]
    for close, furthest in lost:
        org_index = rng.randrange(len(orgs))
        path = ["new", "qualified", "proposal", "negotiation"][: furthest + 1] + ["lost"]
        deals.append(
            {
                "org": org_index,
                "contact": rng.choice(contacts_by_org[org_index]),
                "stage": "lost",
                "value": _round_value(rng.uniform(10_000, 90_000)),
                "probability": 0,
                "close": close,
                "created": close - rng.randint(20, 80),
                "path": path,
            }
        )
    return deals


def _open_deals(rng: random.Random, orgs: list[dict], contacts_by_org: dict[int, list[int]]) -> list[dict]:
    deals = []
    open_stages = ["new"] * 9 + ["qualified"] * 8 + ["proposal"] * 7 + ["negotiation"] * 6
    late = {9: -4, 17: -6, 24: -7, 25: -3}  # one Qualified, one Proposal, two Negotiation
    for i, stage in enumerate(open_stages):
        org_index = rng.randrange(len(orgs))
        contact = None if i in (3, 12) else rng.choice(contacts_by_org[org_index])
        k = OPEN_STAGES.index(stage)
        created = -rng.randint(15 + 10 * k, 60 + 20 * k)
        close = late.get(i, rng.randint(6, 150))
        probability = PROBABILITY[stage]
        if i in (18, 27):
            probability = 60 if stage == "proposal" else 90
        deals.append(
            {
                "org": org_index,
                "contact": contact,
                "stage": stage,
                "value": _round_value(rng.uniform(8_000, 120_000)),
                "probability": probability,
                "close": close,
                "created": created,
                "path": OPEN_STAGES[: k + 1],
            }
        )
    return deals


def _name_and_date_deals(d: Dates, rng: random.Random, orgs: list[dict], deal_rows: list[dict]) -> None:
    """Each deal's name, its stage changes and its dates."""
    used_names: set[str] = set()
    for row in deal_rows:
        while True:
            name = f"{orgs[row['org']]['short']} {rng.choice(PRODUCTS)}"
            if name not in used_names:
                used_names.add(name)
                break
        row["name"] = name
        row["created_at"] = d.at(row["created"], _work_minutes(rng))
        if row["stage"] in OPEN_STAGES:
            # The latest move of an open deal was some days ago.
            end = max(-rng.randint(1, 25), row["created"] + 1)
        else:
            end = row["close"]
        row["changes"] = _path_changes(row["path"], row["created"], min(end, 0), d, rng)
        last_change = row["changes"][-1][2] if row["changes"] else row["created_at"]
        row["updated_at"] = max(row["created_at"], last_change)


def _place_deals(deal_rows: list[dict]) -> None:
    """Positions: open columns by close date, Won and Lost newest first."""
    for stage in ["new", "qualified", "proposal", "negotiation", "won", "lost"]:
        in_stage = [r for r in deal_rows if r["stage"] == stage]
        reverse = stage in ("won", "lost")
        in_stage.sort(key=lambda r: (r["close"], r["name"]), reverse=reverse)
        for position, row in enumerate(in_stage, start=1):
            row["position"] = float(position)


def _sample_deals(d: Dates, rng: random.Random, orgs: list[dict], contacts_by_org: dict[int, list[int]]) -> list[dict]:
    deal_rows = (
        _won_deals(rng, orgs, contacts_by_org)
        + _lost_deals(rng, orgs, contacts_by_org)
        + _open_deals(rng, orgs, contacts_by_org)
    )
    _name_and_date_deals(d, rng, orgs, deal_rows)
    _place_deals(deal_rows)
    return deal_rows


def _sample_statuses(d: Dates, rng: random.Random, people: list[dict], deal_rows: list[dict]) -> list[dict]:
    """Won deals' contacts become customers, with their entries. Returns those
    conversions, and gives the other contacts their statuses."""
    conversions = []
    converted: set[int] = set()
    for index, row in sorted(
        enumerate(deal_rows), key=lambda pair: pair[1]["changes"][-1][2] if pair[1]["changes"] else d.now
    ):
        if row["stage"] == "won" and row["contact"] is not None and row["contact"] not in converted:
            converted.add(row["contact"])
            when = row["changes"][-1][2]
            conversions.append(
                {
                    "contact": row["contact"],
                    "deal": index,
                    "from_status": "qualified" if rng.random() < 0.7 else "lead",
                    "at": when,
                }
            )
            people[row["contact"]]["status"] = "customer"
    with_org = [i for i, p in enumerate(people) if p["org"] is not None and p["status"] == "lead"]
    for index in rng.sample(with_org, max(0, 30 - len(converted))):
        people[index]["status"] = "customer"
    open_contacts = [
        r["contact"]
        for r in deal_rows
        if r["stage"] in ("proposal", "negotiation", "qualified")
        and r["contact"] is not None
        and people[r["contact"]]["status"] == "lead"
    ]
    qualified: list[int] = []
    for index in open_contacts + rng.sample(range(len(people)), len(people)):
        if len(qualified) >= 15:
            break
        if people[index]["status"] == "lead" and index not in qualified:
            qualified.append(index)
    for index in qualified:
        people[index]["status"] = "qualified"
    return conversions


class _Activities:
    """The sample activities, added in order."""

    def __init__(self, d: Dates, rng: random.Random) -> None:
        self.d = d
        self.rng = rng
        self.rows: list[dict] = []

    def add(self, kind, target, offset, minutes, type_, description, follow_up=None, done=False):
        self.rows.append(
            {
                "kind": kind,
                "target": target,
                "type": type_,
                "description": description,
                "occurred_at": self.d.at(offset, minutes),
                "follow_up_date": self.d.day(follow_up) if follow_up is not None else None,
                "done": done,
            }
        )

    def add_past(self, kind: str, target: int, offset: int) -> None:
        """A past call, email or note, sometimes with a follow-up that's done."""
        rng = self.rng
        type_ = rng.choices(["call", "email", "note"], weights=[4, 4, 2])[0]
        due, done = self._past_follow_up(offset)
        self.add(kind, target, offset, _work_minutes(rng), type_, rng.choice(DESCRIPTIONS[type_]), due, done)

    def _past_follow_up(self, offset: int):
        if self.rng.random() < 0.35:
            due = offset + self.rng.randint(2, 10)
            if due < 0:
                return due, True
        return None, False


def _sample_activities(d: Dates, rng: random.Random, people: list[dict], deal_rows: list[dict]) -> list[dict]:
    acts = _Activities(d, rng)
    for index, row in enumerate(deal_rows):
        last_day = min(row["close"], -1) if row["stage"] in ("won", "lost") else -1
        first_day = min(row["created"], last_day)
        for _ in range(rng.randint(2, 4)):
            acts.add_past("deal", index, rng.randint(first_day, last_day))

    for index in rng.sample(range(len(people)), 30):
        for _ in range(rng.randint(1, 2)):
            acts.add_past("contact", index, -rng.randint(3, 200))

    open_deal_indexes = [i for i, r in enumerate(deal_rows) if r["stage"] in OPEN_STAGES]
    late_stage_deals = [i for i in open_deal_indexes if deal_rows[i]["stage"] in ("proposal", "negotiation")]
    targets = iter(rng.sample(late_stage_deals, len(late_stage_deals)))
    lead_contacts = iter([i for i, p in enumerate(people) if p["status"] != "customer"])
    for group, items in OPEN_FOLLOW_UPS.items():
        for n, (due, type_, description) in enumerate(items):
            if group == "today" or (group != "overdue" and n % 2 == 1):
                kind, target = "contact", next(lead_contacts)
            else:
                kind, target = "deal", next(targets, rng.choice(open_deal_indexes))
            occurred = min(due - rng.randint(3, 6), -rng.randint(1, 8))
            acts.add(kind, target, occurred, _work_minutes(rng), type_, description, due, False)

    negotiation = [i for i in open_deal_indexes if deal_rows[i]["stage"] == "negotiation"]
    for n, (offset, minutes, type_, description) in enumerate(RECENT):
        if n % 2 == 0:
            acts.add("deal", negotiation[n // 2], offset, minutes, type_, description)
        else:
            acts.add("contact", next(lead_contacts), offset, minutes, type_, description)
    return acts.rows


def _sample_rows(d: Dates) -> dict:
    """Build every row of the sample data, linked by list positions. One random
    generator makes them all, so the order of these steps sets the data."""
    rng = random.Random(SEED)
    orgs = _sample_orgs(d, rng)
    people = _sample_people(d, rng, orgs)
    contacts_by_org: dict[int, list[int]] = {}
    for index, p in enumerate(people):
        if p["org"] is not None:
            contacts_by_org.setdefault(p["org"], []).append(index)
    deal_rows = _sample_deals(d, rng, orgs, contacts_by_org)
    conversions = _sample_statuses(d, rng, people, deal_rows)
    acts = _sample_activities(d, rng, people, deal_rows)
    return {"orgs": orgs, "people": people, "deals": deal_rows, "conversions": conversions, "activities": acts}


def _load_sample(conn: Connection, d: Dates) -> dict[str, int]:
    data = _sample_rows(d)
    org_ids = _insert(
        conn,
        organizations,
        [{k: o[k] for k in ("name", "website", "industry", "notes", "created_at", "updated_at")} for o in data["orgs"]],
    )
    contact_ids = _insert(
        conn,
        contacts,
        [
            {
                "name": p["name"],
                "email": p["email"],
                "phone": p["phone"],
                "job_title": p["job_title"],
                "organization_id": org_ids[p["org"]] if p["org"] is not None else None,
                "status": p["status"],
                "created_at": p["created_at"],
                "updated_at": p["updated_at"],
            }
            for p in data["people"]
        ],
    )
    deal_ids = _insert(
        conn,
        deals,
        [
            {
                "name": r["name"],
                "organization_id": org_ids[r["org"]],
                "contact_id": contact_ids[r["contact"]] if r["contact"] is not None else None,
                "stage": r["stage"],
                "value": r["value"],
                "probability": r["probability"],
                "close_date": d.day(r["close"]),
                "position": r["position"],
                "created_at": r["created_at"],
                "updated_at": r["updated_at"],
            }
            for r in data["deals"]
        ],
    )
    _insert(
        conn,
        stage_changes,
        [
            {
                "deal_id": deal_ids[index],
                "from_stage": a,
                "to_stage": b,
                "changed_at": when,
                "created_at": when,
                "updated_at": when,
            }
            for index, r in enumerate(data["deals"])
            for a, b, when in r["changes"]
        ],
    )
    _insert(
        conn,
        status_changes,
        [
            {
                "contact_id": contact_ids[c["contact"]],
                "from_status": c["from_status"],
                "to_status": "customer",
                "deal_id": deal_ids[c["deal"]],
                "deal_name": data["deals"][c["deal"]]["name"],
                "changed_at": c["at"],
                "created_at": c["at"],
                "updated_at": c["at"],
            }
            for c in data["conversions"]
        ],
    )
    _insert(
        conn,
        activities,
        [
            {
                "type": a["type"],
                "contact_id": contact_ids[a["target"]] if a["kind"] == "contact" else None,
                "deal_id": deal_ids[a["target"]] if a["kind"] == "deal" else None,
                "description": a["description"],
                "occurred_at": a["occurred_at"],
                "follow_up_date": a["follow_up_date"],
                "done": a["done"],
                "created_at": a["occurred_at"],
                "updated_at": a["occurred_at"],
            }
            for a in data["activities"]
        ],
    )
    return {
        "organizations": len(org_ids),
        "contacts": len(contact_ids),
        "deals": len(deal_ids),
        "activities": len(data["activities"]),
    }


# The large speed dataset (R-PERF-1), for tests only ------------------------

LARGE_PREFIXES = [
    "Alder",
    "Birch",
    "Cedar",
    "Delta",
    "Ember",
    "Falcon",
    "Granite",
    "Harbor",
    "Iris",
    "Jasper",
    "Kestrel",
    "Linden",
    "Maple",
    "North",
    "Onyx",
    "Pioneer",
    "Quarry",
    "River",
    "Summit",
    "Timber",
    "Union",
    "Vale",
    "Willow",
    "Yarrow",
    "Zenith",
    "Acorn",
    "Beacon",
    "Cobalt",
    "Drift",
    "Echo",
    "Fern",
    "Glen",
    "Heath",
    "Indigo",
    "Juniper",
    "Knoll",
    "Lark",
    "Meadow",
    "Nimbus",
    "Oak",
    "Pine",
    "Quill",
    "Ridge",
    "Sable",
    "Thorn",
    "Upland",
    "Vista",
    "Wren",
    "Aspen",
    "Bramble",
    "Copper",
    "Dune",
    "Elm",
    "Flint",
    "Grove",
    "Hollow",
    "Ivy",
    "Jade",
    "Kelp",
    "Laurel",
]
LARGE_SUFFIXES = [
    "Logistics",
    "Health",
    "Manufacturing",
    "Retail",
    "Bank",
    "Schools",
    "Hotels",
    "Builders",
    "Legal",
    "Foods",
    "Freight",
    "Clinics",
    "Textiles",
    "Outfitters",
    "Insurance",
    "Academy",
    "Inns",
    "Construction",
    "Partners",
    "Dental",
    "Couriers",
    "Plastics",
    "Credit Union",
    "Care Homes",
    "Systems",
    "Labs",
    "Supply",
    "Works",
    "Group",
    "Studios",
    "Energy",
    "Farms",
    "Motors",
    "Media",
    "Marine",
    "Pharma",
    "Security",
    "Travel",
    "Waste",
    "Water",
    "Air",
    "Rail",
    "Steel",
    "Paper",
    "Glass",
    "Print",
    "Signs",
    "Tools",
    "Tiles",
    "Gardens",
]
LARGE_INDUSTRIES = [
    "Logistics",
    "Healthcare",
    "Manufacturing",
    "Retail",
    "Financial services",
    "Education",
    "Hospitality",
    "Construction",
    "Legal",
    "Energy",
    "Media",
    "Agriculture",
]
LARGE_FIRST = [
    "Aaron",
    "Abby",
    "Adele",
    "Ahmed",
    "Alan",
    "Alma",
    "Amir",
    "Anna",
    "Arlo",
    "Asha",
    "Ben",
    "Bianca",
    "Boris",
    "Bree",
    "Caleb",
    "Cara",
    "Chen",
    "Cleo",
    "Dara",
    "Dev",
    "Dina",
    "Eli",
    "Elsa",
    "Emre",
    "Erin",
    "Ezra",
    "Faye",
    "Finn",
    "Gail",
    "Gus",
    "Hana",
    "Hari",
    "Ida",
    "Ines",
    "Ira",
    "Jack",
    "Jana",
    "Joel",
    "June",
    "Kai",
    "Kara",
    "Kofi",
    "Lena",
    "Leo",
    "Lina",
    "Luis",
    "Mara",
    "Max",
    "Mila",
    "Nate",
    "Nell",
    "Nico",
    "Noor",
    "Olga",
    "Omar",
    "Pia",
    "Quinn",
    "Raj",
    "Rhea",
    "Rory",
    "Ruby",
    "Sam",
    "Sana",
    "Seth",
    "Sian",
    "Tess",
    "Tim",
    "Uma",
    "Vera",
    "Wade",
    "Wes",
    "Xena",
    "Yara",
    "Yusuf",
    "Zara",
    "Zeke",
    "Abel",
    "Bea",
    "Cyrus",
    "Dot",
]
LARGE_LAST = [
    "Abbott",
    "Baker",
    "Banks",
    "Barr",
    "Bishop",
    "Blake",
    "Bond",
    "Boyd",
    "Brennan",
    "Burke",
    "Cain",
    "Carr",
    "Chase",
    "Cole",
    "Conway",
    "Cross",
    "Dale",
    "Day",
    "Dean",
    "Diaz",
    "Drake",
    "Dunn",
    "Eaton",
    "Ellis",
    "Ford",
    "Fox",
    "Frost",
    "Gale",
    "Gill",
    "Gray",
    "Hart",
    "Hayes",
    "Hill",
    "Holt",
    "Hood",
    "Hunt",
    "Irwin",
    "Jain",
    "Kane",
    "Keane",
    "Khan",
    "King",
    "Knox",
    "Lane",
    "Lowe",
    "Lynch",
    "Mack",
    "Marsh",
    "May",
    "Moss",
    "Nash",
    "Neal",
    "Noble",
    "Oakes",
    "Page",
    "Park",
    "Pratt",
    "Price",
    "Rees",
    "Reid",
    "Rhodes",
    "Rowe",
    "Sharp",
    "Shaw",
    "Stone",
    "Swift",
    "Todd",
    "Vance",
    "Wall",
    "Ward",
    "Webb",
    "West",
    "Wolfe",
    "Wood",
    "Young",
]


def _load_large(conn: Connection, d: Dates) -> dict[str, int]:
    rng = random.Random(SEED + 1)

    org_rows = []
    for i in range(3000):
        prefix = LARGE_PREFIXES[i % len(LARGE_PREFIXES)]
        suffix = LARGE_SUFFIXES[(i // len(LARGE_PREFIXES)) % len(LARGE_SUFFIXES)]
        created = d.at(-rng.randint(400, 900), _work_minutes(rng))
        org_rows.append(
            {
                "name": f"{prefix} {suffix}",
                "website": f"www.{prefix.lower()}{suffix.lower().replace(' ', '')}.com"
                if rng.random() < 0.85
                else None,
                "industry": rng.choice(LARGE_INDUSTRIES) if rng.random() < 0.9 else None,
                "notes": None,
                "created_at": created,
                "updated_at": created,
            }
        )
    org_ids = _insert(conn, organizations, org_rows)

    contact_rows = []
    for i in range(6000):
        first = LARGE_FIRST[i % len(LARGE_FIRST)]
        last = LARGE_LAST[(i // len(LARGE_FIRST)) % len(LARGE_LAST)]
        created = d.at(-rng.randint(30, 800), _work_minutes(rng))
        contact_rows.append(
            {
                "name": f"{first} {last}",
                "email": f"{first}.{last}{i}@example.com".lower() if rng.random() < 0.9 else None,
                "phone": f"(555) 01{i % 100:02d}-{i:04d}" if rng.random() < 0.8 else None,
                "job_title": rng.choice(JOB_TITLES) if rng.random() < 0.85 else None,
                "organization_id": rng.choice(org_ids) if rng.random() < 0.97 else None,
                "status": rng.choices(["lead", "qualified", "customer"], weights=[4, 2, 4])[0],
                "created_at": created,
                "updated_at": created,
            }
        )
    contact_ids = _insert(conn, contacts, contact_rows)

    stages = (["new", "qualified", "proposal", "negotiation"] * 250) + ["won"] * 2800 + ["lost"] * 1200
    deal_rows, histories = [], []
    positions = {s: 0 for s in PROBABILITY}
    for i, stage in enumerate(stages):
        if stage in OPEN_STAGES:
            close = rng.randint(-30, 200)
            created = -rng.randint(10, 300)
            path = OPEN_STAGES[: OPEN_STAGES.index(stage) + 1]
        else:
            close = -rng.randint(0, 1000)
            created = close - rng.randint(20, 120)
            reached = rng.randint(0, 3)
            path = ["new", "qualified", "proposal", "negotiation"][: reached + 1] + [stage]
        positions[stage] += 1
        when = d.at(created, _work_minutes(rng))
        deal_rows.append(
            {
                "name": f"{LARGE_PREFIXES[i % 60]} {PRODUCTS[i % len(PRODUCTS)]} {i + 1}",
                "organization_id": rng.choice(org_ids),
                "contact_id": rng.choice(contact_ids) if rng.random() < 0.9 else None,
                "stage": stage,
                "value": rng.randint(5, 150) * 1000,
                "probability": PROBABILITY[stage],
                "close_date": d.day(close),
                "position": float(positions[stage]),
                "created_at": when,
                "updated_at": when,
            }
        )
        end = min(close, 0) if stage not in OPEN_STAGES else -1
        histories.append(_path_changes(path, created, max(end, created), d, rng))
    deal_ids = _insert(conn, deals, deal_rows)
    _insert(
        conn,
        stage_changes,
        [
            {
                "deal_id": deal_ids[i],
                "from_stage": a,
                "to_stage": b,
                "changed_at": when,
                "created_at": when,
                "updated_at": when,
            }
            for i, changes in enumerate(histories)
            for a, b, when in changes
        ],
    )

    activity_rows = []
    for i in range(50000):
        on_deal = rng.random() < 0.5
        offset = -rng.randint(1, 730)
        when = d.at(offset, _work_minutes(rng))
        follow_up, done = None, False
        if rng.random() < 0.2:
            follow_up = d.day(offset + rng.randint(2, 10))
            done = True
        if i < 30:
            follow_up = d.day(rng.randint(-5, 12))
            done = False
        type_ = rng.choice(["note", "call", "email"])
        activity_rows.append(
            {
                "type": type_,
                "contact_id": None if on_deal else rng.choice(contact_ids),
                "deal_id": rng.choice(deal_ids) if on_deal else None,
                "description": rng.choice(DESCRIPTIONS[type_]),
                "occurred_at": when,
                "follow_up_date": follow_up,
                "done": done,
                "created_at": when,
                "updated_at": when,
            }
        )
    _insert(conn, activities, activity_rows)
    return {
        "organizations": len(org_ids),
        "contacts": len(contact_ids),
        "deals": len(deal_ids),
        "activities": len(activity_rows),
    }


def load(large: bool = False) -> dict[str, int]:
    """Replace all data with the sample data (or the large dataset), in one
    transaction. Creates the tables first if the database is new."""
    if not db.tables_exist():
        db.create_tables()
    d = Dates()
    with db.transaction() as conn:
        clear(conn)
        return _load_large(conn, d) if large else _load_sample(conn, d)


def main(argv: list[str]) -> int:
    large = "--large" in argv
    counts = load(large=large)
    what = "the large test dataset" if large else "the sample data"
    print(
        f"Loaded {what} into {db.database_file()}: "
        f"{counts['organizations']:,} organizations, {counts['contacts']:,} contacts, "
        f"{counts['deals']:,} deals and {counts['activities']:,} activities."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
