"""Request bodies, with plain-English messages for each field.

Every field is optional at this level. Creating checks the required fields
in the services, and editing (PATCH) changes only the fields that were sent
(`model_fields_set`).
"""

import re
from datetime import date, datetime, timezone

from pydantic import BaseModel, ConfigDict, field_validator

from backend.stages import STAGES, STATUSES

MAX_VALUE = 100_000_000
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _strip(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _check_length(value: str | None, limit: int) -> str | None:
    if value is not None and len(value) > limit:
        raise ValueError(f"Use {limit:,} characters or fewer.")
    return value


class Body(BaseModel):
    model_config = ConfigDict(extra="ignore")

    def sent(self, field: str) -> bool:
        return field in self.model_fields_set


class OrganizationIn(Body):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name", "website", "industry", "notes", mode="before")
    @classmethod
    def strip(cls, value):
        return _strip(value)

    @field_validator("name")
    @classmethod
    def check_name(cls, value):
        if not value:
            raise ValueError("Enter a name.")
        return _check_length(value, 200)

    @field_validator("website")
    @classmethod
    def check_website(cls, value):
        return _check_length(value, 500)

    @field_validator("industry")
    @classmethod
    def check_industry(cls, value):
        return _check_length(value, 100)

    @field_validator("notes")
    @classmethod
    def check_notes(cls, value):
        return _check_length(value, 5000)


class ContactIn(Body):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: str | None = None

    @field_validator("name", "email", "phone", "job_title", "status", mode="before")
    @classmethod
    def strip(cls, value):
        return _strip(value)

    @field_validator("name")
    @classmethod
    def check_name(cls, value):
        if not value:
            raise ValueError("Enter a name.")
        return _check_length(value, 200)

    @field_validator("email")
    @classmethod
    def check_email(cls, value):
        if value is not None and (len(value) > 320 or not EMAIL.match(value)):
            raise ValueError("Enter an email address like name@example.com.")
        return value

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value):
        return _check_length(value, 50)

    @field_validator("job_title")
    @classmethod
    def check_job_title(cls, value):
        return _check_length(value, 200)

    @field_validator("status")
    @classmethod
    def check_status(cls, value):
        if value not in STATUSES:
            raise ValueError("Choose Lead, Qualified or Customer.")
        return value


class DealIn(Body):
    name: str | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: str | None = None
    value: int | None = None
    probability: int | None = None
    close_date: date | None = None

    @field_validator("name", "stage", mode="before")
    @classmethod
    def strip(cls, value):
        return _strip(value)

    @field_validator("name")
    @classmethod
    def check_name(cls, value):
        if not value:
            raise ValueError("Enter a name.")
        return _check_length(value, 200)

    @field_validator("stage")
    @classmethod
    def check_stage(cls, value):
        if value not in STAGES:
            raise ValueError("Choose a stage.")
        return value

    @field_validator("value")
    @classmethod
    def check_value(cls, value):
        if value is None or not 0 <= value <= MAX_VALUE:
            raise ValueError("Enter a value from $0 to $100,000,000.")
        return value

    @field_validator("probability")
    @classmethod
    def check_probability(cls, value):
        if value is None or not 0 <= value <= 100:
            raise ValueError("Enter a probability from 0 to 100.")
        return value

    @field_validator("close_date")
    @classmethod
    def check_close_date(cls, value):
        if value is None:
            raise ValueError("Enter a close date.")
        return value


class MoveIn(Body):
    stage: str | None = None
    before_id: int | None = None

    @field_validator("stage")
    @classmethod
    def check_stage(cls, value):
        if value not in STAGES:
            raise ValueError("Choose a stage.")
        return value


class ActivityIn(Body):
    type: str | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    @field_validator("type", "description", mode="before")
    @classmethod
    def strip(cls, value):
        return _strip(value)

    @field_validator("type")
    @classmethod
    def check_type(cls, value):
        if value not in ("note", "call", "email"):
            raise ValueError("Choose Note, Call or Email.")
        return value

    @field_validator("description")
    @classmethod
    def check_description(cls, value):
        if not value:
            raise ValueError("Enter a description.")
        return _check_length(value, 5000)

    @field_validator("occurred_at")
    @classmethod
    def to_naive_utc(cls, value):
        if value is None:
            raise ValueError("Enter when it happened.")
        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value.replace(microsecond=0)

    @field_validator("done")
    @classmethod
    def check_done(cls, value):
        return bool(value)


# Messages for Pydantic's own errors (wrong type and the like).
TYPE_MESSAGES = {
    "missing": "This is required.",
    "int_parsing": "Enter a whole number.",
    "int_from_float": "Enter a whole number.",
    "int_type": "Enter a whole number.",
    "date_parsing": "Enter a date.",
    "date_from_datetime_parsing": "Enter a date.",
    "date_from_datetime_inexact": "Enter a date.",
    "date_type": "Enter a date.",
    "datetime_parsing": "Enter a date and time.",
    "datetime_from_date_parsing": "Enter a date and time.",
    "datetime_type": "Enter a date and time.",
    "bool_parsing": "Choose yes or no.",
    "bool_type": "Choose yes or no.",
    "string_type": "Enter text.",
    "json_invalid": "The request couldn't be read.",
    "model_attributes_type": "The request couldn't be read.",
}


def message_for(error: dict) -> str:
    if error.get("type") == "value_error":
        message = str(error.get("msg", ""))
        return message.removeprefix("Value error, ")
    return TYPE_MESSAGES.get(str(error.get("type")), "Check this value.")
