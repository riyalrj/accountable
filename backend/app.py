"""Puts the backend together: its routes, its errors, who may call it and who's asking."""

import logging
from collections.abc import Collection
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Protocol
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

from backend import routes
from backend.db import Database
from backend.errors import ApiError, wrong
from backend.settings import time_zone

LOCAL_NAMES = frozenset({"localhost", "127.0.0.1"})
NOTHING_HERE = ApiError(404, "There's nothing at this address.")
SIGNED_OUT = ApiError(401, "Sign in to carry on.")

log = logging.getLogger("uvicorn.error")


class SignIn(Protocol):
    """How the app knows who's asking: the local app's teammates, or Supabase's sign-in."""

    def user_id(self, token: str) -> str | None:
        """The person's id from a token, or nothing if it can't be trusted. A 503 if it can't be
        checked."""
        ...

    def settings(self, database: Database) -> dict:
        """What the browser needs before anyone signs in, besides the time zone."""
        ...


def is_from_this_app(request: Request, host_names: Collection[str]) -> bool:
    """False for another website reaching in through the browser.

    Browsers say which site sent a request in the Origin header. The app's own requests come from
    the address they're sent to, so the two must match.
    """
    host = request.headers.get("host", "")
    origin = request.headers.get("origin")
    return urlsplit(f"//{host}").hostname in host_names and (
        origin is None or urlsplit(origin).netloc == host
    )


def is_api(request: Request) -> bool:
    path = request.url.path
    return path == "/api" or path.startswith("/api/")


def token_in(request: Request) -> str | None:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        return None
    return token.strip() or None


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


def create_app(
    address: Path | str, sign_in: SignIn, host_names: Collection[str] = LOCAL_NAMES
) -> FastAPI:
    """`address` is a SQLite file or a Postgres address. `host_names` are the ones it answers to."""

    @asynccontextmanager
    async def prepare_database(app: FastAPI):
        if isinstance(address, Path):
            address.parent.mkdir(parents=True, exist_ok=True)
        app.state.database = Database(address)
        try:
            app.state.database.prepare()
            yield
        finally:
            app.state.database.close()

    app = FastAPI(
        title="Accountable",
        openapi_url=None,
        docs_url=None,
        redoc_url=None,
        lifespan=prepare_database,
    )
    app.include_router(routes.api)

    @app.get("/app-settings")
    def app_settings(request: Request):
        """For the sign-in screen, so it needs no sign-in. It holds nothing private."""
        return {"time_zone": time_zone().key} | sign_in.settings(request.app.state.database)

    # The last one added runs first, so another website is refused before anything else.
    @app.middleware("http")
    async def check_who_is_asking(request: Request, call_next):
        """Every request under /api needs a token that's been checked, before FastAPI reads it."""
        if is_api(request):
            token = token_in(request)
            try:
                user_id = token and await run_in_threadpool(sign_in.user_id, token)
            except ApiError as error:
                return error.response()
            if not user_id:
                return SIGNED_OUT.response()
            request.state.user_id = user_id
        return await call_next(request)

    @app.middleware("http")
    async def refuse_other_websites(request: Request, call_next):
        if not is_from_this_app(request, host_names):
            return ApiError(403, "Accountable only answers requests from its own pages.").response()
        return await call_next(request)

    answer_errors(app)
    return app


def answer_errors(app: FastAPI) -> None:
    """Every error has the same shape: a message a person can read, and one for each field."""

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
