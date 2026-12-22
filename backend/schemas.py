"""What each request accepts, and what it says about a value it can't.

Each kind of record has two versions. In the `...Changes` one, for editing, a field that was left out
stays as it is. The `New...` one also checks the fields that were left out, so a missing name is
refused the same way as a blank one.
"""

import re
from datetime import date, datetime
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Path
from pydantic import BaseModel, BeforeValidator, ConfigDict
from pydantic_core import PydanticCustomError

from backend import clock
from backend.stages import STAGES
from backend.tables import ACTIVITY_TYPES, CONTACT_STATUSES, MAX_VALUE

SHORT_TEXT = 200
LONG_TEXT = 5_000
# Postgres keeps ids in 4 bytes, so a larger one can't be any record's.
MAX_ID = 2**31 - 1

# What a required field holds until it's filled in. The checks refuse both.
NO_TEXT = ""
NO_NUMBER = -1


def refuse(message: str) -> PydanticCustomError:
    return PydanticCustomError("wrong_value", "{message}", {"message": message})


def text(limit: int, if_blank: str | None = None):
    """Text without spaces around it. Blank is refused with `if_blank`, or saved as nothing."""

    def check(value):
        if value is None or (isinstance(value, str) and not value.strip()):
            if if_blank:
                raise refuse(if_blank)
            return None
        if not isinstance(value, str):
            raise refuse("Enter some text.")
        if len(value.strip()) > limit:
            raise refuse(f"Use {limit:,} characters or fewer.")
        # Half an emoji, or the hidden character number 0, which Postgres can't store
        if re.search(r"[\ud800-\udfff\x00]", value):
            raise refuse("This has a character that can't be saved. Type it again.")
        return value.strip()

    return BeforeValidator(check)


def choice(choices: list[str], message: str):
    def check(value):
        if value not in choices:
            raise refuse(message)
        return value

    return BeforeValidator(check)


def whole_number(highest: int, message: str, too_high: str):
    def check(value):
        if not isinstance(value, int) or isinstance(value, bool) or value < 0:
            raise refuse(message)
        if value > highest:
            raise refuse(too_high)
        return value

    return BeforeValidator(check)


def check_email(value: str | None) -> str | None:
    if value and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
        raise refuse("Enter an email address like name@example.com.")
    return value


def check_website(value: str | None) -> str | None:
    """Adds https:// if it's missing, and refuses addresses that aren't for a website."""
    if not value:
        return value
    has_scheme = re.match(r"[a-z][a-z0-9+.-]*:(?!\d)", value, re.IGNORECASE)
    address = value if has_scheme else f"https://{value}"
    try:
        parts = urlsplit(address)
        usable = parts.scheme in ("http", "https") and re.fullmatch(
            r"[^\s.]+(\.[^\s.]+)+", parts.hostname or ""
        )
    except ValueError:
        usable = False
    if not usable or re.search(r"\s", address):
        raise refuse("Enter a web address like https://example.com.")
    return address


def check_date(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    try:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError
        day = date.fromisoformat(value)
    except (TypeError, ValueError):
        raise refuse("Enter a date.") from None
    if not 1900 <= day.year <= 2100:
        raise refuse("Check the year.")
    return value


def check_happened_at(value: str | None) -> str:
    if value is None:
        return clock.stamp(clock.now())
    try:
        moment = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        raise refuse("Enter a date and time.") from None
    if moment.tzinfo is None:
        raise refuse("Enter a date and time with its time zone.")
    if moment.year < 1900:
        raise refuse("Check the year.")
    if moment > clock.now():
        raise refuse(
            "This can't be in the future. For something still to do, set a follow-up date."
        )
    return clock.stamp(moment)


def check_link(value: int | None) -> int | None:
    if value is None:
        return None
    if not isinstance(value, int) or isinstance(value, bool) or not 1 <= value <= MAX_ID:
        raise refuse("Choose one from the list.")
    return value


def name_of(kind: str):
    return Annotated[str, text(SHORT_TEXT, if_blank=f"Enter the {kind}'s name.")]


# When there are two checks, the last one listed runs first.
RecordId = Annotated[int, Path(ge=1, le=MAX_ID)]
OrganizationName = name_of("organization")
ContactName = name_of("contact")
DealName = name_of("deal")
OptionalText = Annotated[str | None, text(SHORT_TEXT)]
Notes = Annotated[str | None, text(LONG_TEXT)]
Description = Annotated[str, text(LONG_TEXT, if_blank="Say what happened.")]
Website = Annotated[str | None, BeforeValidator(check_website), text(SHORT_TEXT)]
Email = Annotated[str | None, BeforeValidator(check_email), text(SHORT_TEXT)]
Link = Annotated[int | None, BeforeValidator(check_link)]
OptionalDate = Annotated[str | None, BeforeValidator(check_date)]
# With no time given, it happened now.
HappenedAt = Annotated[str | None, BeforeValidator(check_happened_at)]
Status = Annotated[str, choice(CONTACT_STATUSES, "Choose lead, qualified or customer.")]
Stage = Annotated[str, choice(STAGES, "Choose a stage.")]
ActivityType = Annotated[str, choice(ACTIVITY_TYPES, "Choose note, call or email.")]
Value = Annotated[
    int,
    whole_number(
        MAX_VALUE, "Enter a whole number of dollars, 0 or more.", f"Enter ${MAX_VALUE:,} or less."
    ),
]
PERCENTAGE = "Enter a whole number from 0 to 100."
Probability = Annotated[int, whole_number(100, PERCENTAGE, PERCENTAGE)]
Position = Annotated[
    int, whole_number(MAX_ID, "Enter a place, 0 or more.", "Enter a smaller number.")
]


class Changes(BaseModel):
    model_config = ConfigDict(extra="forbid")

    def given(self) -> dict:
        """Only the fields that were sent."""
        return self.model_dump(exclude_unset=True)


class OrganizationChanges(Changes):
    name: OrganizationName = NO_TEXT
    website: Website = None
    industry: OptionalText = None
    notes: Notes = None


class NewOrganization(OrganizationChanges):
    model_config = ConfigDict(validate_default=True)


class ContactChanges(Changes):
    name: ContactName = NO_TEXT
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: Link = None
    status: Status = "lead"


class NewContact(ContactChanges):
    model_config = ConfigDict(validate_default=True)


class DealChanges(Changes):
    name: DealName = NO_TEXT
    organization_id: Link = None
    contact_id: Link = None
    stage: Stage = "New"
    value: Value = NO_NUMBER
    probability: Probability = 0
    close_date: OptionalDate = None


class NewDeal(DealChanges):
    model_config = ConfigDict(validate_default=True)


class Move(BaseModel):
    model_config = ConfigDict(extra="forbid", validate_default=True)

    stage: Stage = NO_TEXT
    position: Position = NO_NUMBER


class ActivityChanges(Changes):
    type: ActivityType = NO_TEXT
    description: Description = NO_TEXT
    happened_at: HappenedAt = None
    follow_up_date: OptionalDate = None
    done: bool = False


class GivenName(BaseModel):
    """Someone's own name, the first time they sign in."""

    model_config = ConfigDict(extra="forbid", validate_default=True)

    name: Annotated[str, text(SHORT_TEXT, if_blank="Enter your name.")] = NO_TEXT


class NewActivity(ActivityChanges):
    model_config = ConfigDict(validate_default=True)

    contact_id: Link = None
    deal_id: Link = None
