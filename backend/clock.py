"""The only place that reads the computer's clock, so tests can set the day and time."""

from datetime import date, datetime, timezone


def now() -> datetime:
    return datetime.now(timezone.utc)


def today() -> date:
    """Today where the computer is, which may be a different day from the one in UTC."""
    return now().astimezone().date()


def stamp(moment: datetime) -> str:
    """A time the way it's stored and sent: in UTC, with a Z, so it sorts in order as text."""
    in_utc = moment.astimezone(timezone.utc)
    return in_utc.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def local_day(stamped: str) -> str:
    """The day a stored time falls on, where the computer is."""
    return datetime.fromisoformat(stamped).astimezone().date().isoformat()
