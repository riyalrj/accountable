"""Puts the backend together: its routes, its errors and who may call it."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

from backend import activities, contacts, dashboard, deals, organizations
from backend.db import Database
from backend.errors import ApiError, wrong
from backend.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY

LOCAL_NAMES = {"localhost", "127.0.0.1"}
NOTHING_HERE = ApiError(404, "There's nothing at this address.")

log = logging.getLogger("uvicorn.error")
api = APIRouter(prefix="/api")


@api.get("/stages")
def list_stages():
    return [
        {"name": stage, "probability": USUAL_PROBABILITY[stage], "open": stage in OPEN_STAGES}
        for stage in STAGES
    ]


for section in (organizations, contacts, deals, activities, dashboard):
    api.include_router(section.router)


def is_from_this_app(request: Request) -> bool:
    """False for another website reaching in through the browser.

    Browsers say which site sent a request in the Origin header. The app's own requests come from
    the address they're sent to, so the two must match.
    """
    host = request.headers.get("host", "")
    origin = request.headers.get("origin")
    return urlsplit(f"//{host}").hostname in LOCAL_NAMES and (
        origin is None or urlsplit(origin).netloc == host
    )


def describe(error: RequestValidationError) -> ApiError:
    """Turns the library's error into a message for each field."""
    problems = error.errors()
    if any(problem["loc"][0] == "path" for problem in problems):
        return NOTHING_HERE
    fields = {}
    for problem in problems:
        # Broken JSON has a position here, where a wrong value has the name of its field.
        if len(problem["loc"]) > 1 and isinstance(problem["loc"][1], str):
            understood = problem["type"] == "wrong_value"
            message = problem["msg"] if understood else "This can't be saved here."
            fields.setdefault(problem["loc"][1], message)
    return wrong(fields) if fields else ApiError(422, "This request couldn't be read.")


def create_app(db_path: Path) -> FastAPI:
    @asynccontextmanager
    async def prepare_database(app: FastAPI):
        db_path.parent.mkdir(parents=True, exist_ok=True)
        app.state.database = Database(db_path)
        app.state.database.prepare()
        yield
        app.state.database.close()

    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, lifespan=prepare_database)
    app.include_router(api)

    @app.middleware("http")
    async def refuse_other_websites(request: Request, call_next):
        if not is_from_this_app(request):
            return ApiError(403, "Accountable only answers requests from its own pages.").response()
        return await call_next(request)

    @app.exception_handler(ApiError)
    async def known_error(_: Request, error: ApiError):
        return error.response()

    @app.exception_handler(RequestValidationError)
    async def wrong_values(_: Request, error: RequestValidationError):
        return describe(error).response()

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, error: HTTPException):
        if error.status_code == 404:
            return NOTHING_HERE.response()
        return ApiError(error.status_code, error.detail).response()

    @app.exception_handler(OperationalError)
    async def database_error(_: Request, error: OperationalError):
        log.error("The database couldn't be used: %s", error.orig)
        message = "The data couldn't be read or saved. Try again in a moment."
        return ApiError(503, message).response()

    @app.exception_handler(Exception)
    async def unexpected_error(_: Request, error: Exception):
        return ApiError(500, "Something went wrong, and nothing was changed. Try again.").response()

    return app
