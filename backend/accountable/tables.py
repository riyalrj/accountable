"""The five tables from the spec's data model, with their checks and indexes."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    and_,
    func,
    or_,
)

from accountable.rules import ACTIVITY_TYPES, CONTACT_STATUSES, STAGE_KEYS

metadata = MetaData()

# Names compare and sort without regard to case, and their indexes do too.
NAME = String(collation="NOCASE")


def _required(column: Column) -> CheckConstraint:
    return CheckConstraint(func.length(func.trim(column)) > 0, name=f"{column.name}_required")


_org_name = Column("name", NAME, nullable=False)
organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    _org_name,
    Column("website", String),
    Column("industry", String(collation="NOCASE")),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _required(_org_name),
)

_contact_name = Column("name", NAME, nullable=False)
_contact_status = Column("status", String, nullable=False, default="lead")
contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    _contact_name,
    Column("email", String(collation="NOCASE")),
    Column("phone", String),
    Column("job_title", String(collation="NOCASE")),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="CASCADE")),
    _contact_status,
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _required(_contact_name),
    CheckConstraint(_contact_status.in_(CONTACT_STATUSES), name="status_known"),
)

_deal_name = Column("name", NAME, nullable=False)
_deal_stage = Column("stage", String, nullable=False)
_deal_value = Column("value", Integer, nullable=False)
_deal_probability = Column("probability", Integer, nullable=False)
deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    _deal_name,
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    _deal_stage,
    _deal_value,
    _deal_probability,
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _required(_deal_name),
    CheckConstraint(_deal_stage.in_(STAGE_KEYS), name="stage_known"),
    CheckConstraint(_deal_value >= 0, name="value_not_negative"),
    CheckConstraint(and_(_deal_probability >= 0, _deal_probability <= 100), name="probability_0_to_100"),
)

_activity_type = Column("type", String, nullable=False)
_activity_contact = Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"))
_activity_deal = Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"))
_activity_description = Column("description", Text, nullable=False)
activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    _activity_type,
    _activity_contact,
    _activity_deal,
    _activity_description,
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    _required(_activity_description),
    CheckConstraint(_activity_type.in_(ACTIVITY_TYPES), name="type_known"),
    CheckConstraint(
        or_(
            and_(_activity_contact.is_not(None), _activity_deal.is_(None)),
            and_(_activity_contact.is_(None), _activity_deal.is_not(None)),
        ),
        name="one_contact_or_one_deal",
    ),
)

_from_stage = Column("from_stage", String)
_to_stage = Column("to_stage", String, nullable=False)
stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
    _from_stage,
    _to_stage,
    Column("changed_at", DateTime, nullable=False),
    CheckConstraint(or_(_from_stage.is_(None), _from_stage.in_(STAGE_KEYS)), name="from_stage_known"),
    CheckConstraint(_to_stage.in_(STAGE_KEYS), name="to_stage_known"),
)

# The foreign keys, the board's order, close dates, follow-ups and the names used to search and sort.
Index("ix_organizations_name", organizations.c.name)
Index("ix_contacts_name", contacts.c.name)
Index("ix_contacts_organization_id", contacts.c.organization_id)
Index("ix_deals_name", deals.c.name)
Index("ix_deals_organization_id", deals.c.organization_id)
Index("ix_deals_contact_id", deals.c.contact_id)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_deals_close_date", deals.c.close_date)
Index("ix_activities_contact_id", activities.c.contact_id)
Index("ix_activities_deal_id", activities.c.deal_id)
Index("ix_activities_follow_up", activities.c.follow_up_date, activities.c.done)
Index("ix_stage_changes_deal_id", stage_changes.c.deal_id)

ALL_TABLES = (organizations, contacts, deals, activities, stage_changes)
