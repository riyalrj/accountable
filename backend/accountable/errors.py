"""Errors in plain words: 422 {"errors": {field: message}} and 404 {"detail": "Not found"}."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class FieldError(Exception):
    """One or more fields failed a check. Turned into a 422."""

    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


class NotFound(Exception):
    """The record doesn't exist. Turned into a 404."""


# What to say when a required field is missing or blank.
REQUIRED = {
    "name": "Enter a name",
    "organization_id": "Choose an organization",
    "value": "Enter a value",
    "probability": "Enter a probability from 0 to 100",
    "stage": "Choose a stage",
    "close_date": "Enter a close date",
    "description": "Enter a description",
    "type": "Choose note, call or email",
    "occurred_at": "Enter when it happened",
    "status": "Choose a status",
}

# What to say when a field holds something it can't take.
INVALID = {
    "value": "Enter a whole number of dollars, 0 or more",
    "probability": "Enter a probability from 0 to 100",
    "stage": "Choose a stage",
    "status": "Choose lead, qualified or customer",
    "type": "Choose note, call or email",
    "close_date": "Enter a close date, such as Dec 31, 2026",
    "follow_up_date": "Enter a follow-up date, such as Dec 31, 2026",
    "occurred_at": "Enter a date and time",
    "done": "Choose done or not done",
    "organization_id": "Choose an organization",
    "contact_id": "Choose a contact",
    "deal_id": "Choose a deal",
    "before_id": "Choose a deal in that stage",
    "page": "Enter a page number, 1 or more",
    "page_size": "Enter a page size, 1 or more",
    "order": "Choose asc or desc",
    "late": "Choose true or false",
    "offset": "Enter an offset, 0 or more",
}

MISSING_TYPES = {"missing", "string_too_short"}


def required(field: str) -> str:
    return REQUIRED.get(field, "Fill in this field")


def plain_message(field: str, error: dict[str, Any]) -> str:
    kind = error.get("type", "")
    if kind == "value_error":
        # Our own validators raise ValueError with a plain message.
        return str(error.get("ctx", {}).get("error", "Check this field"))
    if kind == "extra_forbidden":
        return "This can't be changed"
    if kind in MISSING_TYPES:
        return required(field)
    return INVALID.get(field, "Check this field")


def _field_of(location: tuple[Any, ...]) -> str:
    parts = [str(part) for part in location if part not in ("body", "query", "path")]
    return parts[0] if parts else "body"


def install(app: FastAPI) -> None:
    @app.exception_handler(FieldError)
    async def field_error(_request: Request, error: FieldError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"errors": error.errors})

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, error: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for item in error.errors():
            field = _field_of(tuple(item.get("loc", ())))
            if field == "body":
                errors.setdefault("body", "Send the fields as a JSON object")
                continue
            errors.setdefault(field, plain_message(field, item))
        return JSONResponse(status_code=422, content={"errors": errors})

    @app.exception_handler(NotFound)
    async def not_found(_request: Request, _error: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": "Not found"})
