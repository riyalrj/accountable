"""The one place the code asks for the time, so tests can fix it.

Call these as `clock.today()` and `clock.now()` (not imported by name), so a
test that replaces them is seen everywhere.
"""

from datetime import UTC, date, datetime, time


def today() -> date:
    """Today's date on this computer (R-FMT-4)."""
    return date.today()


def now() -> datetime:
    """The current time as naive UTC, the way the database stores it."""
    return datetime.now(UTC).replace(tzinfo=None)


def local_to_utc(value: datetime) -> datetime:
    """A naive local date and time as naive UTC."""
    return value.astimezone(UTC).replace(tzinfo=None)


def start_of_local_day(day: date) -> datetime:
    """Midnight at the start of a local day, as naive UTC."""
    return local_to_utc(datetime.combine(day, time()))
