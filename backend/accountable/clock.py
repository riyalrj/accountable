"""Today and now, in local time. Nothing else calls date.today() or datetime.now()."""

from datetime import date, datetime

_fixed_today: date | None = None


def set_today(value: date | None) -> None:
    """Fix today's date for tests. None goes back to the computer's clock."""
    global _fixed_today
    _fixed_today = value


def today() -> date:
    return _fixed_today or date.today()


def now() -> datetime:
    """The current local time, to the second. When today is fixed, the date is today's."""
    current = datetime.now().replace(microsecond=0)
    if _fixed_today is None:
        return current
    return datetime.combine(_fixed_today, current.time())
