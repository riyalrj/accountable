"""Errors the services raise, turned into JSON replies in main.py."""


class NotFound(Exception):
    def __init__(self, what: str = "record") -> None:
        super().__init__(f"{what} not found")
        self.what = what


class Invalid(Exception):
    """A 422 with a message per field: {"errors": {"field": "message"}}."""

    def __init__(self, errors: dict[str, str]) -> None:
        super().__init__("; ".join(f"{k}: {v}" for k, v in errors.items()))
        self.errors = errors
