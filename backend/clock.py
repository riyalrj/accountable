"""The only place that reads the clock or works out a day, so tests can set the time and the zone.

Days are in the team's time zone, whatever the computer's is. Nothing in the backend asks for the
computer's own zone.
"""

from datetime import UTC, date, datetime

from backend.settings import time_zone


def now() -> datetime:
    return datetime.now(UTC)


def team_time(moment: datetime) -> datetime:
    return moment.astimezone(time_zone())


def today() -> date:
    """Today in the team's time zone, which may be a different day from the one in UTC."""
    return team_time(now()).date()


def stamp(moment: datetime) -> str:
    """A time the way it's stored and sent: in UTC, with a Z, so it sorts in order as text."""
    in_utc = moment.astimezone(UTC)
    return in_utc.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def team_day(stamped: str) -> str:
    """The day a stored time falls on, in the team's time zone."""
    return team_time(datetime.fromisoformat(stamped)).date().isoformat()
