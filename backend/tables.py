"""The five tables. The database itself protects the links between records.

Dates are text such as 2026-12-18 and times are text such as 2026-12-18T14:30:12.000Z, which sort in
order. `sqlite_autoincrement` means an id is never used twice, even after its record is deleted.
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

metadata = MetaData()


def link(name: str, to: str, when_deleted: str) -> Column:
    return Column(name, ForeignKey(f"{to}.id", ondelete=when_deleted), index=True)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", String),
    Column("created_at", String, nullable=False),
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
    Column("created_at", String, nullable=False),
    CheckConstraint(column("status").in_(CONTACT_STATUSES)),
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
    Column("created_at", String, nullable=False),
    CheckConstraint(column("stage").in_(STAGES)),
    CheckConstraint(column("value").between(0, MAX_VALUE)),
    CheckConstraint(column("probability").between(0, 100)),
    CheckConstraint(or_(column("stage").in_(OPEN_STAGES), column("close_date").is_not(None))),
    CheckConstraint(or_(column("stage") != "Won", column("probability") == 100)),
    CheckConstraint(or_(column("stage") != "Lost", column("probability") == 0)),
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
    Column("created_at", String, nullable=False),
    CheckConstraint(column("type").in_(ACTIVITY_TYPES)),
    # It belongs to exactly one contact or one deal.
    CheckConstraint(column("contact_id").is_(None) != column("deal_id").is_(None)),
    CheckConstraint(or_(column("follow_up_date").is_not(None), column("done", Boolean).is_(False))),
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
    # What a move on the board to Won or Lost replaced. Undo puts it back.
    Column("before", JSON(none_as_null=True)),
    sqlite_autoincrement=True,
)
