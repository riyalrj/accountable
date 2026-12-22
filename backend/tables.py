"""The six tables, as the migrations leave them. The database itself protects the links between them.

Dates are text such as 2026-12-18 and times are text such as 2026-12-18T14:30:12.000Z, which sort in
order. `sqlite_autoincrement` means an id is never used twice, even after its record is deleted.

Every rule and link has a name, because Alembic can't keep one without it when a later migration
rebuilds a SQLite table. Change the tables only with a new migration in backend/migrations/.
"""

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    column,
    or_,
)

from backend.stages import OPEN_STAGES, STAGES

CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]
MAX_VALUE = 999_999_999

NAMES = {
    "ix": "ix_%(table_name)s_%(column_0_name)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s",
    "pk": "pk_%(table_name)s",
}
metadata = MetaData(naming_convention=NAMES)


def link(name: str, to: str, when_deleted: str) -> Column:
    return Column(name, ForeignKey(f"{to}.id", ondelete=when_deleted), index=True)


def person(name: str) -> Column:
    """Who did something. People are never deleted, so this is never blank."""
    return Column(name, ForeignKey("people.id"), nullable=False, index=True)


def who_and_when() -> list[Column]:
    """Who added a record and when, and who last changed it and when."""
    return [
        Column("created_at", String, nullable=False),
        person("created_by"),
        Column("updated_at", String, nullable=False),
        person("updated_by"),
    ]


people = Table(
    "people",
    metadata,
    Column("id", Integer, primary_key=True),
    # Their id in Supabase, or a made-up teammate's
    Column("user_id", String, nullable=False, unique=True),
    Column("name", String, nullable=False),
    Column("created_at", String, nullable=False),
    sqlite_autoincrement=True,
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", String),
    *who_and_when(),
    sqlite_autoincrement=True,
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    link("organization_id", "organizations", "SET NULL"),
    Column("status", String, nullable=False),
    *who_and_when(),
    CheckConstraint(column("status").in_(CONTACT_STATUSES), name="status"),
    sqlite_autoincrement=True,
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    link("organization_id", "organizations", "SET NULL"),
    link("contact_id", "contacts", "SET NULL"),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", String),
    # The card's place in its column on the board, counted from 0 at the top
    Column("position", Integer, nullable=False),
    *who_and_when(),
    CheckConstraint(column("stage").in_(STAGES), name="stage"),
    CheckConstraint(column("value").between(0, MAX_VALUE), name="value"),
    CheckConstraint(column("probability").between(0, 100), name="probability"),
    CheckConstraint(
        or_(column("stage").in_(OPEN_STAGES), column("close_date").is_not(None)),
        name="closed_on",
    ),
    CheckConstraint(or_(column("stage") != "Won", column("probability") == 100), name="won"),
    CheckConstraint(or_(column("stage") != "Lost", column("probability") == 0), name="lost"),
    sqlite_autoincrement=True,
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    link("contact_id", "contacts", "CASCADE"),
    link("deal_id", "deals", "CASCADE"),
    Column("description", String, nullable=False),
    Column("happened_at", String, nullable=False),
    Column("follow_up_date", String),
    Column("done", Boolean, nullable=False, default=False),
    *who_and_when(),
    CheckConstraint(column("type").in_(ACTIVITY_TYPES), name="type"),
    # It belongs to exactly one contact or one deal.
    CheckConstraint(
        column("contact_id").is_(None) != column("deal_id").is_(None), name="one_record"
    ),
    CheckConstraint(
        or_(column("follow_up_date").is_not(None), column("done", Boolean).is_(False)),
        name="done_needs_a_date",
    ),
    sqlite_autoincrement=True,
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    link("deal_id", "deals", "CASCADE"),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", String, nullable=False),
    person("changed_by"),
    # What a move on the board to Won or Lost replaced. Undo puts it back.
    Column("before", JSON(none_as_null=True)),
    sqlite_autoincrement=True,
)

RECORDS = [organizations, contacts, deals, activities, stage_changes]
