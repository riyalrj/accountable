"""The shared app, against Supabase, the way Render runs it.

    python -m backend.shared          runs it, once `npm run build` has built the frontend
    python -m backend.shared check    only checks the three Supabase settings

`npm start` runs both, with the settings from .env. This is the only module that reads them, and it
never falls back to the local data or the made-up teammates.
"""

import os
import socket
import sys
from collections.abc import Collection, Mapping
from pathlib import Path
from typing import NamedTuple

import uvicorn
from fastapi import FastAPI
from sqlalchemy.exc import SQLAlchemyError

from backend import pages, shared_settings
from backend.app import LOCAL_NAMES, create_app
from backend.db import CantStart, Database
from backend.settings import REPO_ROOT, backend_port
from backend.shared_settings import SharedSettings, WrongSettings
from backend.sign_in import SupabaseSignIn

BUILT_FRONTEND = REPO_ROOT / "frontend" / "dist"


class Listening(NamedTuple):
    host: str
    port: int
    host_names: Collection[str]


def where_to_listen(environ: Mapping[str, str] = os.environ) -> Listening:
    """On Render, every address on the port it gives, answering only to the service's own name.
    Anywhere else, this computer only."""
    render_name = environ.get("RENDER_EXTERNAL_HOSTNAME")
    if render_name:
        return Listening("0.0.0.0", int(environ.get("PORT", "10000")), frozenset({render_name}))
    return Listening("127.0.0.1", backend_port(), LOCAL_NAMES)


def shared_app(
    settings: SharedSettings,
    host_names: Collection[str] = LOCAL_NAMES,
    built: Path = BUILT_FRONTEND,
) -> FastAPI:
    sign_in = SupabaseSignIn(settings.supabase_url, settings.publishable_key)
    app = create_app(settings.database_url, sign_in, host_names)
    pages.serve(app, built)
    return app


def read_settings() -> SharedSettings:
    try:
        return shared_settings.read()
    except WrongSettings as wrong:
        sys.exit(f"The shared app can't start until these settings are fixed:\n{wrong}")


def prepare(database_url: str) -> None:
    """Brings the tables up to date before the server starts, so a problem is said plainly."""
    database = Database(database_url)
    try:
        database.prepare()
    except CantStart as error:
        sys.exit(str(error))
    except SQLAlchemyError as error:
        reason = str(getattr(error, "orig", error)).strip().splitlines()[0]
        sys.exit(f"The database couldn't be reached, so the shared app can't start. ({reason})")
    finally:
        database.close()


def main(arguments: list[str]) -> None:
    if arguments not in ([], ["check"]):
        sys.exit("Use `python -m backend.shared`, or `python -m backend.shared check`.")
    settings = read_settings()
    if arguments == ["check"]:
        print("The Supabase settings look right.")
        return
    if not (BUILT_FRONTEND / "index.html").is_file():
        sys.exit("The frontend hasn't been built. Run `npm run build` first, or use `npm start`.")
    listening = where_to_listen()
    try:
        listener = socket.create_server((listening.host, listening.port))
    except OSError:
        sys.exit(f"Port {listening.port} is already in use, so Accountable can't start.")
    prepare(settings.database_url)
    app = shared_app(settings, listening.host_names)
    if not os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
        print(f"Accountable is at http://localhost:{listening.port}, using the live data.")
    uvicorn.Server(uvicorn.Config(app, log_level="warning")).run(sockets=[listener])


if __name__ == "__main__":
    main(sys.argv[1:])
