"""Pydantic models for every request and response."""

import re
from datetime import date, datetime
from typing import Annotated, Any, ClassVar, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints

from accountable.errors import FieldError, required

StageKey = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _blank_to_none(value: Any) -> Any:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _check_email(value: str | None) -> str | None:
    if value is not None and not EMAIL.match(value):
        raise ValueError("Enter a valid email address, such as name@example.com")
    return value


def _local_time(value: datetime) -> datetime:
    """Times are stored as local time without a timezone."""
    if value.tzinfo is not None:
        value = value.astimezone().replace(tzinfo=None)
    return value.replace(microsecond=0)


RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
Email = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_check_email)]
Money = Annotated[int, Field(ge=0)]
Probability = Annotated[int, Field(ge=0, le=100)]
LocalDateTime = Annotated[datetime, AfterValidator(_local_time)]
OptionalDate = Annotated[date | None, BeforeValidator(_blank_to_none)]


class Changes(BaseModel):
    """A PATCH body: only the fields that were sent count as changes."""

    model_config = ConfigDict(extra="forbid")
    # Fields that can be left out of a PATCH but can't be cleared.
    not_null: ClassVar[tuple[str, ...]] = ()

    def changes(self) -> dict[str, Any]:
        data = self.model_dump(exclude_unset=True)
        errors = {field: required(field) for field in self.not_null if field in data and data[field] is None}
        if errors:
            raise FieldError(errors)
        return data


# Organizations


class OrganizationIn(BaseModel):
    name: RequiredText
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationPatch(Changes):
    not_null = ("name",)
    name: RequiredText | None = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class Ref(BaseModel):
    id: int
    name: str


class OrganizationRow(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    contact_count: int
    open_deal_count: int
    open_value: int


class Organization(OrganizationRow):
    notes: str | None
    deal_count: int
    won_value: int
    created_at: datetime
    updated_at: datetime


class OrganizationDeletePreview(BaseModel):
    name: str
    contacts: int
    deals: int
    activities: int


# Contacts


class ContactIn(BaseModel):
    name: RequiredText
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(Changes):
    not_null = ("name", "status")
    name: RequiredText | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status | None = None


class ContactRow(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization: Ref | None


class Contact(ContactRow):
    created_at: datetime
    updated_at: datetime


class ContactDeletePreview(BaseModel):
    name: str
    activities: int
    deals: int
    organization: Ref | None


# Deals


class DealIn(BaseModel):
    name: RequiredText
    organization_id: int
    contact_id: int | None = None
    stage: StageKey = "new"
    value: Money
    probability: Probability | None = None
    close_date: OptionalDate = None


class DealPatch(Changes):
    not_null = ("name", "organization_id", "stage", "value", "probability", "close_date")
    name: RequiredText | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: StageKey | None = None
    value: Money | None = None
    probability: Probability | None = None
    close_date: OptionalDate = None


class DealMove(BaseModel):
    stage: StageKey
    before_id: int | None = None


class DealRow(BaseModel):
    id: int
    name: str
    organization: Ref
    contact: Ref | None
    stage: StageKey
    value: int
    probability: int
    close_date: date
    late: bool


class Deal(DealRow):
    expected: int
    position: int
    created_at: datetime
    updated_at: datetime


class DealDeletePreview(BaseModel):
    name: str
    activities: int


# Activities


class ActivityIn(BaseModel):
    type: ActivityType = "note"
    contact_id: int | None = None
    deal_id: int | None = None
    description: RequiredText
    occurred_at: LocalDateTime | None = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityPatch(Changes):
    """contact_id and deal_id are left out: an activity stays where it was logged."""

    not_null = ("type", "description", "occurred_at", "done")
    type: ActivityType | None = None
    description: RequiredText | None = None
    occurred_at: LocalDateTime | None = None
    follow_up_date: OptionalDate = None
    done: bool | None = None


class Activity(BaseModel):
    id: int
    type: ActivityType
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    overdue: bool
    due_in_days: int | None
    created_at: datetime
    updated_at: datetime


# Timelines


class TimelineItem(BaseModel):
    kind: Literal["activity", "stage_change"]
    id: int
    at: datetime
    # Activities
    type: ActivityType | None = None
    description: str | None = None
    follow_up_date: date | None = None
    done: bool | None = None
    overdue: bool | None = None
    due_in_days: int | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    # Stage changes
    from_stage: StageKey | None = None
    to_stage: StageKey | None = None
    # On a contact's timeline, the deal an entry comes from
    deal: Ref | None = None


class Timeline(BaseModel):
    items: list[TimelineItem]
    has_more: bool


# Pipeline


class Card(BaseModel):
    id: int
    name: str
    organization: Ref
    contact: Ref | None
    value: int
    probability: int
    close_date: date
    late: bool


class Column(BaseModel):
    stage: StageKey
    count: int
    value: int
    expected: int
    # 90 for Won and Lost, which show only the deals closed in that many days. None for open stages.
    closed_window_days: int | None
    deals: list[Card]


class Pipeline(BaseModel):
    open_value: int
    open_expected: int
    open_count: int
    late_count: int
    columns: list[Column]


# Dashboard


class MonthFigures(BaseModel):
    month: str  # YYYY-MM
    revenue: int
    won: int
    lost: int


class StageFigures(BaseModel):
    stage: StageKey
    count: int
    value: int
    expected: int


class FunnelStep(BaseModel):
    stage: StageKey
    value: int
    share_of_previous: int | None


class RecordRef(BaseModel):
    kind: Literal["contact", "deal"]
    id: int
    name: str


class FollowUp(BaseModel):
    activity_id: int
    type: ActivityType
    description: str
    follow_up_date: date
    due_in_days: int
    record: RecordRef


class FollowUps(BaseModel):
    overdue: list[FollowUp]
    coming_up: list[FollowUp]


class RecentItem(TimelineItem):
    record: RecordRef


class Dashboard(BaseModel):
    today: date
    revenue_this_month: int
    revenue_last_month: int
    change_pct: int | None
    won_this_month: int
    open_value: int
    open_count: int
    expected: int
    win_rate: int | None
    won_12m: int
    lost_12m: int
    months: list[MonthFigures]
    pipeline: list[StageFigures]
    funnel: list[FunnelStep]
    follow_ups: FollowUps
    recent: list[RecentItem]


class ListPage[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int
