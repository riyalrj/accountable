"""The sample records: the same every time, with dates counted from the day they're loaded.

The deals are the ones in docs/mockups/shared.js, so the dashboard can be checked against the mockup.
Names are made up. Web addresses, emails and phone numbers use ranges reserved for examples, so none
of them reaches a real person.

The three made-up teammates added the records and made the stage changes between them, and some
records were last changed by a different one from the one who added them. Times are worked out in
the team's time zone.
"""

from calendar import monthrange
from datetime import date, datetime, time, timedelta
from typing import NamedTuple

from sqlalchemy import Connection, insert

from backend import clock, teammates
from backend.figures import last_12_months
from backend.records import add_row
from backend.stages import OPEN_STAGES
from backend.tables import activities, contacts, deals, organizations, people, stage_changes

# Alex Rivera, Jordan Lee and Sam Whitfield
TEAMMATES = [(id, name) for id, name in teammates.TEAMMATES.items() if name is not None]


class Deal(NamedTuple):
    name: str
    organization: str
    stage: str
    value: int
    probability: int
    # Open deals: the day they should close, and how long they've been at their stage
    closes_in: int = 0
    days_at_stage: int | None = None
    # Closed deals: the month and day they closed, and the furthest open stage they got to
    months_back: int = 0
    day: int = 1
    reached: str = "Negotiation"


def won(name, organization, value, months_back, day):
    return Deal(name, organization, "Won", value, 100, months_back=months_back, day=day)


def lost(name, organization, value, months_back, day, reached):
    return Deal(name, organization, "Lost", value, 0, 0, None, months_back, day, reached)


# Name, industry, notes, then the main contact with their job title and status
ORGANIZATIONS = [
    ("Bluebird Bakery", "Food and drink", "Three shops and a wholesale kitchen.",
     "Sofia Marino", "Owner", "lead"),
    ("Juniper Outdoors", "Retail", "Camping and climbing gear. Busiest from April to August.",
     "Isla McRae", "Store Manager", "customer"),
    ("Lantern Theatre", "Arts and events", "A charity, so larger purchases go to the board.",
     "Nina Petrov", "General Manager", "lead"),
    ("Willow Creek Farms", "Agriculture", "Family farm with its own dairy.",
     "Peter Novak", "Farm Manager", "lead"),
    ("Quayside Cafes", "Food and drink", "Six cafes. Prefers to try things in one cafe first.",
     "Kofi Mensah", "Operations Manager", "customer"),
    ("Granite Peak Gyms", "Health and fitness", "Opening a fourth gym next year.",
     "Carlos Mendes", "Managing Director", "customer"),
    ("Meridian Surveyors", "Professional services", "Most of the team works on site.",
     "Amy Lindqvist", "Office Manager", "customer"),
    ("Kestrel Freight", "Transport", "Runs 40 vans from two depots.",
     "Omar Farouk", "Fleet Manager", "customer"),
    ("Copperfield Insurance", "Financial services", "New suppliers need a security review.",
     "Grace Okafor", "Head of Claims", "qualified"),
    ("Fernhill School", "Education", "Orders are easiest to place before the end of term.",
     "Daniel Kim", "IT Coordinator", "customer"),
    ("Maple Row Stores", "Retail", "Eight stores, each with its own manager.",
     "Lucy Tran", "Head of Retail", "customer"),
    ("Pinecrest Clinic", "Healthcare", "Anything with patient details needs approval first.",
     "Ravi Nair", "Practice Manager", "qualified"),
    ("Riverside Printing", "Manufacturing", "Works two shifts, so call before 2 PM.",
     "Chloe Dubois", "Production Manager", "customer"),
    ("Oakline Furniture", "Manufacturing", "Workshop and showroom on the same site.",
     "Hannah Weiss", "Sales Director", "customer"),
    ("Larkspur Hotels", "Hospitality", "Four hotels, with one team buying for all of them.",
     "Elena Ruiz", "Group Operations Manager", "customer"),
    ("Harbor Foods", "Food and drink", "Found us through Quayside Cafes.",
     "Priya Shah", "Warehouse Manager", "qualified"),
    ("Cedar & Stone Builders", "Construction", "Pays on the last Friday of the month.",
     "Marcus Hale", "Project Director", "customer"),
    ("Tidewater Marine", "Transport", "Boat repairs and parts.",
     "James Adeyemi", "Parts Manager", "customer"),
    ("Summit Legal", "Professional services", "Renews its support every December.",
     "Ben Whitlock", "Practice Director", "customer"),
    ("Brightwell Dental", "Healthcare", "Two practices. Installs have to be on a Sunday.",
     "Tom Becker", "Practice Owner", "customer"),
]  # fmt: skip

# Name, job title, organization and status
OTHER_CONTACTS = [
    ("Leo Fontaine", "Head Baker", "Bluebird Bakery", "lead"),
    ("Maya Lindgren", "Buyer", "Juniper Outdoors", "qualified"),
    ("Oscar Bell", "Technical Manager", "Lantern Theatre", "lead"),
    ("Ruth Calloway", "Bookkeeper", "Willow Creek Farms", "lead"),
    ("Yusuf Demir", "Cafe Manager", "Quayside Cafes", "customer"),
    ("Ingrid Solberg", "Membership Manager", "Granite Peak Gyms", "customer"),
    ("Theo Marchetti", "Senior Surveyor", "Meridian Surveyors", "lead"),
    ("Aisha Bello", "Finance Manager", "Kestrel Freight", "customer"),
    ("Victor Lund", "IT Security Lead", "Copperfield Insurance", "qualified"),
    ("Joanna Frost", "Head Teacher", "Fernhill School", "customer"),
    ("Samir Haddad", "Store Manager", "Maple Row Stores", "lead"),
    ("Beatriz Costa", "Reception Lead", "Pinecrest Clinic", "lead"),
    ("Noah Sinclair", "Finance Director", "Larkspur Hotels", "customer"),
    ("Freya Olsen", "Hotel Manager", "Larkspur Hotels", "qualified"),
    ("Dominic Reyes", "Buying Manager", "Harbor Foods", "lead"),
    ("Paula Jensen", "Site Manager", "Cedar & Stone Builders", "qualified"),
    ("Hugo Laurent", "Workshop Lead", "Tidewater Marine", "lead"),
    ("Camille Roux", "Legal Secretary", "Summit Legal", "customer"),
    ("Arjun Mehta", "Practice Manager", "Brightwell Dental", "qualified"),
    ("Tessa Morgan", "Showroom Manager", "Oakline Furniture", "lead"),
    ("Malik Johnson", "Owner", None, "lead"),
    ("Wendy Albright", "Office Manager", None, "lead"),
    ("Stefan Keller", "Independent Consultant", None, "qualified"),
    ("Farah Aziz", None, None, "lead"),
    ("Gideon Park", "Director", None, "lead"),
]
# A few details are missing, as they are in real records.
NO_EMAIL = {"Ruth Calloway", "Malik Johnson", "Hugo Laurent"}
NO_PHONE = {"Maya Lindgren", "Farah Aziz", "Samir Haddad", "Gideon Park"}
AREA_CODES = [212, 312, 415, 617, 206]

DEALS = [
    Deal("Recipe database", "Bluebird Bakery", "New", 7600, 10, closes_in=-7),
    Deal("Store wifi rollout", "Juniper Outdoors", "New", 31000, 20, closes_in=91),
    Deal("Box office upgrade", "Lantern Theatre", "New", 22000, 10, closes_in=77),
    Deal("Stock control system", "Willow Creek Farms", "New", 18000, 10, closes_in=70),
    Deal("Online ordering", "Quayside Cafes", "New", 15400, 10, closes_in=63),
    Deal("Booking website", "Granite Peak Gyms", "New", 12500, 10, closes_in=56),
    Deal("Phone system", "Meridian Surveyors", "New", 9800, 10, closes_in=42),
    Deal("Delivery route planner", "Kestrel Freight", "Qualified", 41500, 25, closes_in=-9),
    Deal("Claims portal", "Copperfield Insurance", "Qualified", 58000, 25, closes_in=84),
    Deal("Classroom tablets", "Fernhill School", "Qualified", 34000, 30, closes_in=42),
    Deal("Loyalty app", "Maple Row Stores", "Qualified", 28000, 25, closes_in=70, days_at_stage=2),
    Deal("Patient reminders", "Pinecrest Clinic", "Qualified", 26000, 25, closes_in=35),
    Deal("Print job tracking", "Riverside Printing", "Qualified", 19500, 25, closes_in=49),
    Deal("Showroom tour", "Oakline Furniture", "Proposal", 16800, 50, closes_in=-3),
    Deal("Room booking system", "Larkspur Hotels", "Proposal", 64000, 50, closes_in=42),
    Deal("Warehouse scanners", "Harbor Foods", "Proposal", 46000, 50, closes_in=28),
    Deal("Site safety app", "Cedar & Stone Builders", "Proposal", 38500, 50, closes_in=12),
    Deal("Parts catalog", "Tidewater Marine", "Proposal", 33200, 50, closes_in=56),
    Deal("Case file archive", "Summit Legal", "Proposal", 27000, 60, closes_in=21),
    Deal("Till replacement", "Maple Row Stores", "Negotiation", 39000, 75, closes_in=-2),
    Deal("Fleet tracking", "Kestrel Freight", "Negotiation", 74000, 75, closes_in=25, days_at_stage=1),
    Deal("Clinic network upgrade", "Brightwell Dental", "Negotiation", 52000, 75, closes_in=4),
    Deal("Annual support plan", "Larkspur Hotels", "Negotiation", 24000, 90, closes_in=13),
    Deal("Payroll setup", "Cedar & Stone Builders", "Negotiation", 21500, 80, closes_in=5),
    won("Support renewal", "Summit Legal", 14000, months_back=0, day=18),
    won("Workshop tablets", "Tidewater Marine", 32750, months_back=0, day=10),
    won("Menu screens", "Quayside Cafes", 24500, months_back=0, day=3),
    won("Cold store sensors", "Larkspur Hotels", 38000, months_back=1, day=25),
    won("Design file storage", "Riverside Printing", 27400, months_back=1, day=19),
    won("Member check-in", "Granite Peak Gyms", 18000, months_back=1, day=11),
    won("Email move", "Meridian Surveyors", 13000, months_back=1, day=4),
    won("Stockroom scanners", "Maple Row Stores", 36000, months_back=2, day=28),
    won("Quote builder", "Oakline Furniture", 24500, months_back=2, day=15),
    won("Staff rota app", "Brightwell Dental", 19000, months_back=2, day=6),
    won("Driver phones", "Kestrel Freight", 31000, months_back=3, day=29),
    won("School intranet", "Fernhill School", 25800, months_back=3, day=22),
    won("Site cameras", "Cedar & Stone Builders", 18500, months_back=3, day=14),
    won("Laptop refresh", "Summit Legal", 13000, months_back=3, day=3),
    won("Appointment system", "Brightwell Dental", 33900, months_back=4, day=26),
    won("Trade counter tills", "Oakline Furniture", 21000, months_back=4, day=12),
    won("Network rebuild", "Tidewater Marine", 38600, months_back=5, day=16),
    won("Guest wifi", "Larkspur Hotels", 27300, months_back=6, day=25),
    won("Data backup", "Summit Legal", 20500, months_back=6, day=17),
    won("Drawing software", "Meridian Surveyors", 16000, months_back=6, day=4),
    won("Depot network", "Kestrel Freight", 34000, months_back=7, day=28),
    won("Library system", "Fernhill School", 22400, months_back=7, day=19),
    won("Card payments", "Quayside Cafes", 16000, months_back=7, day=7),
    won("Online shop", "Juniper Outdoors", 30000, months_back=8, day=23),
    won("Print server", "Riverside Printing", 16000, months_back=8, day=9),
    won("Door access", "Granite Peak Gyms", 21000, months_back=9, day=26),
    won("Planning software", "Cedar & Stone Builders", 19700, months_back=9, day=17),
    won("Support plan", "Maple Row Stores", 16500, months_back=9, day=5),
    won("Catalog photos", "Oakline Furniture", 28500, months_back=10, day=18),
    won("Boat tracking", "Tidewater Marine", 23500, months_back=11, day=27),
    won("Till support", "Quayside Cafes", 17500, months_back=11, day=13),
    lost("Digital signs", "Juniper Outdoors", 19500, months_back=0, day=15, reached="Negotiation"),
    lost("Records system", "Pinecrest Clinic", 48000, months_back=2, day=21, reached="Negotiation"),
    lost("Ticket printers", "Lantern Theatre", 26500, months_back=4, day=19, reached="Proposal"),
    lost("Branch phones", "Copperfield Insurance", 42000, months_back=5, day=8, reached="Proposal"),
    lost("Milk yield reports", "Willow Creek Farms", 31000, months_back=7, day=13, reached="Qualified"),
    lost("Bakery tills", "Bluebird Bakery", 24000, months_back=8, day=15, reached="Qualified"),
    lost("Seat booking", "Lantern Theatre", 12000, months_back=10, day=11, reached="New"),
]  # fmt: skip

# Type, description, the deal or contact, days ago, and in how many days to follow up
FOLLOW_UPS = [
    ("email", "Send the revised quote", "Till replacement", 7, -4),
    ("call", "Call back about delivery routes", "Omar Farouk", 6, -3),
    ("note", "Send two customer references", "Showroom tour", 5, -1),
    ("call", "Confirm the install date", "Clinic network upgrade", 8, 0),
    ("note", "Ask who signs off the budget", "Grace Okafor", 6, 0),
    ("email", "Check the contract is signed", "Payroll setup", 4, 3),
    ("call", "See how the trial went", "Warehouse scanners", 7, 4),
    ("email", "Send the holiday support hours", "Elena Ruiz", 5, 5),
    ("call", "Book a site visit", "Site safety app", 9, 11),
    ("email", "Share the pricing options", "Room booking system", 4, 18),
    ("note", "Ask about the start of term", "Classroom tablets", 8, 24),
]

# Type, description, the deal or contact, days ago and the time of day
RECENT = [
    ("call", "Agreed the install dates", "Clinic network upgrade", 0, time(10, 5)),
    ("email", "Sent the contract for signing", "Payroll setup", 0, time(9, 12)),
    ("note", "Wants training included in the price", "Warehouse scanners", 1, time(12, 5)),
    ("call", "Asked for more time to compare prices", "Till replacement", 1, time(11, 45)),
    ("email", "Sent a summary of the demo", "Grace Okafor", 2, time(13, 30)),
    ("call", "Left a voicemail", "Omar Farouk", 3, time(16, 10)),
    ("note", "Met at the trade fair and swapped details", "Malik Johnson", 12, time(15, 0)),
    ("call", "Asked what we charge for a small office", "Wendy Albright", 16, time(10, 40)),
    ("email", "Sent the product overview", "Gideon Park", 19, time(9, 25)),
    ("note", "Can introduce us to two of their clients", "Stefan Keller", 23, time(12, 15)),
    ("call", "Wants to talk again after the summer", "Farah Aziz", 40, time(14, 50)),
    ("email", "Asked for an invoice copy, sent the same day", "Aisha Bello", 55, time(11, 5)),
    ("note", "Happy to give us a reference", "Noah Sinclair", 72, time(16, 30)),
]

# Every deal gets one of these when it starts...
STARTED = [
    ("call", "Talked through what they need"),
    ("email", "Sent the product overview"),
    ("call", "Introduced us and what we do"),
    ("note", "Came to us from a customer's recommendation"),
    ("email", "Replied to a question from the website"),
    ("call", "Went through their current setup"),
    ("note", "Comparing us with one other supplier"),
    ("call", "Discussed the budget and timing"),
]
# ...and one of these later on, depending on how it's going.
LATER = {
    "open": [
        ("call", "Answered questions about the setup"),
        ("email", "Shared two examples of similar work"),
        ("note", "Wants to start with one site"),
        ("call", "Went over the quote line by line"),
        ("email", "Sent the notes from our meeting"),
        ("note", "Needs a decision from the finance team"),
        ("call", "Showed them a demo"),
    ],
    "Won": [
        ("call", "Agreed the price and the start date"),
        ("email", "Sent the final quote"),
        ("note", "Finance has approved the spend"),
        ("call", "Went through the contract together"),
        ("email", "Confirmed what's included"),
    ],
    "Lost": [
        ("call", "Budget has been cut for this year"),
        ("note", "Leaning towards a cheaper supplier"),
        ("email", "Asked what would change their mind"),
    ],
}

WON_AT = time(11, 20)
LOST_AT = time(10, 30)


class Calendar:
    """Turns "3 days ago at 4 PM" into dates and times, from the moment the data is loaded."""

    def __init__(self, now: datetime):
        self.zone = clock.time_zone()
        self.now = clock.team_time(now)
        self.today = self.now.date()

    def days_ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    def closed_on(self, deal: Deal) -> date:
        """The day of the month a deal closed, or the nearest one that exists and has happened."""
        year, month = map(
            int, last_12_months(self.today.isoformat())[-1 - deal.months_back].split("-")
        )
        last_day = self.today.day if deal.months_back == 0 else monthrange(year, month)[1]
        return date(year, month, min(deal.day, last_day))

    def at(self, day: date, at: time) -> str:
        """A time on a day. One that hasn't come yet today is brought back to earlier today, in the
        same order as the others."""
        midnight = datetime.combine(day, time(), tzinfo=self.zone)
        planned = datetime.combine(day, at, tzinfo=self.zone)
        if day == self.today:
            room = min(self.now - midnight, timedelta(hours=2))
            planned = min(planned, self.now - room * (1 - (planned - midnight) / timedelta(days=1)))
        return clock.stamp(planned)


def load(connection: Connection) -> None:
    calendar = Calendar(clock.now())
    team = Team(connection, calendar)
    organization_ids = add_organizations(connection, calendar, team)
    contact_ids = add_contacts(connection, calendar, organization_ids, team)
    main_contact = {row[0]: contact_ids[row[3]] for row in ORGANIZATIONS}
    deal_ids = {}
    entries = []
    places = dict.fromkeys((deal.stage for deal in DEALS), 0)

    for number, deal in enumerate(DEALS):
        history = Story(number, deal, calendar, team)
        deal_id = deal_ids[deal.name] = add(
            connection,
            deals,
            name=deal.name,
            organization_id=organization_ids[deal.organization],
            contact_id=main_contact[deal.organization],
            stage=deal.stage,
            value=deal.value,
            probability=deal.probability,
            close_date=history.close_date.isoformat(),
            position=places[deal.stage],
            **history.who_and_when(),
        )
        places[deal.stage] += 1
        for change in history.changes:
            add(connection, stage_changes, deal_id=deal_id, **change)
        entries += [entry | {"deal_id": deal_id} for entry in history.activities()]

    def belongs_to(name: str) -> dict:
        return (
            {"deal_id": deal_ids[name]} if name in deal_ids else {"contact_id": contact_ids[name]}
        )

    for number, (type, description, about, days_ago, follow_up_in) in enumerate(FOLLOW_UPS):
        due = calendar.days_ago(-follow_up_in).isoformat()
        at = calendar.at(calendar.days_ago(days_ago), time(15, 30))
        by = team.member(number)
        entries.append(activity(type, description, at, by, due) | belongs_to(about))
    for number, (type, description, about, days_ago, at) in enumerate(RECENT):
        when = calendar.at(calendar.days_ago(days_ago), at)
        entries.append(
            activity(type, description, when, team.member(number + 1)) | belongs_to(about)
        )

    no_link = {"contact_id": None, "deal_id": None}
    connection.execute(insert(activities), [no_link | entry for entry in entries])


class Team:
    """The made-up teammates, added to `people` first, so the records can say who did what."""

    def __init__(self, connection: Connection, calendar: Calendar):
        joined = calendar.at(calendar.days_ago(480), time(9))
        self.ids = [
            add(connection, people, user_id=id, name=name, created_at=joined)
            for id, name in TEAMMATES
        ]

    def member(self, number: int) -> int:
        return self.ids[number % len(self.ids)]

    def credit(self, number: int, added: str, changed: str | None = None) -> dict:
        """Who added a record and when. One in four was changed later by the next teammate."""
        later = changed is not None and number % 4 == 1
        return {
            "created_at": added,
            "created_by": self.member(number),
            "updated_at": changed if later else added,
            "updated_by": self.member(number + 1 if later else number),
        }


class Story:
    """When a deal was added, the stage changes that brought it here, and what was said."""

    def __init__(self, number: int, deal: Deal, calendar: Calendar, team: Team):
        self.number, self.deal, self.calendar, self.team = number, deal, calendar, team
        is_open = deal.stage in OPEN_STAGES
        furthest = OPEN_STAGES.index(deal.stage if is_open else deal.reached)
        self.stages = OPEN_STAGES[: furthest + 1] + ([] if is_open else [deal.stage])
        between_stages = 6 + number * 3 % 6

        if is_open:
            self.close_date = calendar.days_ago(-deal.closes_in)
            days_at_stage = deal.days_at_stage or (10 if furthest == 0 else 4) + number * 5 % 9
            self.arrived = calendar.days_ago(days_at_stage)
        else:
            self.close_date = self.arrived = calendar.closed_on(deal)
        moves = len(self.stages) - 1
        self.days = [
            self.arrived - timedelta(days=between_stages * (moves - i)) for i in range(moves + 1)
        ]
        self.created_at = calendar.at(self.days[0], time(9, number * 7 % 60))
        self.changes = [
            {
                "from_stage": self.stages[i],
                "to_stage": self.stages[i + 1],
                "changed_at": calendar.at(self.days[i + 1], self.time_of_move(self.stages[i + 1])),
                "changed_by": team.member(number + i + 1),
            }
            for i in range(moves)
        ]

    def who_and_when(self) -> dict:
        """A deal was last changed by its last move, so its page and its timeline agree."""
        last = self.changes[-1] if self.changes else None
        return {
            "created_at": self.created_at,
            "created_by": self.team.member(self.number),
            "updated_at": last["changed_at"] if last else self.created_at,
            "updated_by": last["changed_by"] if last else self.team.member(self.number),
        }

    def time_of_move(self, stage: str) -> time:
        if stage in ("Won", "Lost"):
            return WON_AT if stage == "Won" else LOST_AT
        return time(10 + self.number % 6, self.number * 11 % 60)

    def activities(self) -> list[dict]:
        is_open = self.deal.stage in OPEN_STAGES
        later = LATER["open" if is_open else self.deal.stage]
        # A few days before the deal got where it is now
        later_day = (
            self.arrived - timedelta(days=4)
            if len(self.days) > 1
            else self.arrived + timedelta(days=4)
        )
        # One deal in four started with a follow-up, long since done.
        due = (self.days[0] + timedelta(days=3)).isoformat() if self.number % 4 == 0 else None
        started_at = self.calendar.at(self.days[0], time(11, self.number * 13 % 60))
        later_at = self.calendar.at(later_day, time(14, self.number * 17 % 60))
        first, second = self.team.member(self.number), self.team.member(self.number + 2)
        return [
            activity(*STARTED[self.number % len(STARTED)], started_at, first, due, due is not None),
            activity(*later[self.number % len(later)], later_at, second),
        ]


def activity(
    type: str,
    description: str,
    at: str,
    by: int,
    follow_up_date: str | None = None,
    done: bool = False,
) -> dict:
    return {
        "type": type,
        "description": description,
        "happened_at": at,
        "follow_up_date": follow_up_date,
        "done": done,
        "created_at": at,
        "created_by": by,
        "updated_at": at,
        "updated_by": by,
    }


def add(connection: Connection, table, **values) -> int:
    return add_row(connection, table, values)


def add_organizations(connection: Connection, calendar: Calendar, team: Team) -> dict[str, int]:
    return {
        name: add(
            connection,
            organizations,
            name=name,
            website=f"https://{domain_of(name)}",
            industry=industry,
            notes=notes,
            **team.credit(
                number,
                added=calendar.at(calendar.days_ago(460 - number), time(9, 30)),
                changed=calendar.at(calendar.days_ago(60 + number), time(12, 10)),
            ),
        )
        for number, (name, industry, notes, *_) in enumerate(ORGANIZATIONS)
    }


def add_contacts(
    connection: Connection, calendar: Calendar, organization_ids: dict[str, int], team: Team
) -> dict[str, int]:
    people = [(person, job, name, status) for name, _, _, person, job, status in ORGANIZATIONS]
    ids = {}
    for number, (person, job, organization, status) in enumerate(people + OTHER_CONTACTS):
        address = f"{person.lower().replace(' ', '.')}@{domain_of(organization or person)}"
        phone = f"({AREA_CODES[number % len(AREA_CODES)]}) 555-01{number + 10}"
        ids[person] = add(
            connection,
            contacts,
            name=person,
            email=None if person in NO_EMAIL else address,
            phone=None if person in NO_PHONE else phone,
            job_title=job,
            organization_id=organization_ids.get(organization),
            status=status,
            **team.credit(
                number,
                added=calendar.at(calendar.days_ago(440 - number * 9), time(9, 45)),
                changed=calendar.at(calendar.days_ago(20 + number % 7), time(13, 20)),
            ),
        )
    return ids


def domain_of(name: str) -> str:
    """Addresses ending in .example are reserved, so they never belong to anyone."""
    return "".join(letter for letter in name.lower() if letter.isalpha()) + ".example"
