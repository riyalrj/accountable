"""The FastAPI app: routers, error replies and startup."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import db
from backend.errors import Invalid, NotFound
from backend.routes import activities, contacts, dashboard, deals, organizations, pipeline
from backend.schemas import message_for


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # A new database gets its tables and the sample data (R-RUN-4).
    db.init()
    yield
    db.dispose_all()


app = FastAPI(title="Accountable", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """422 with one plain-English message per field, for the forms."""
    errors: dict[str, str] = {}
    for error in exc.errors():
        loc = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
        field = loc[0] if loc else "body"
        errors.setdefault(field, message_for(error))
    return JSONResponse(status_code=422, content={"errors": errors})


@app.exception_handler(Invalid)
async def invalid(_request: Request, exc: Invalid) -> JSONResponse:
    return JSONResponse(status_code=422, content={"errors": exc.errors})


@app.exception_handler(NotFound)
async def not_found(_request: Request, exc: NotFound) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": f"This {exc.what} doesn't exist."})


@app.get("/api/health")
def health():
    return {"status": "ok"}


for module in (organizations, contacts, deals, activities, pipeline, dashboard):
    app.include_router(module.router)
