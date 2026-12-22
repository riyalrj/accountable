"""Starts the local app's backend, with `python -m backend`. `npm run dev` does this.

It uses the SQLite file and the made-up teammates, and never reads the Supabase settings.
"""

import socket
import sys

import uvicorn

from backend.app import create_app
from backend.db import CantStart, Database
from backend.settings import backend_port, db_path
from backend.teammates import LocalSignIn

# Only this computer can connect. Signing in needs no password, so the network mustn't reach it.
HOST = "127.0.0.1"


def prepare(database: Database) -> None:
    """Brings the tables up to date before the server starts, so a problem is said plainly."""
    try:
        copy = database.prepare()
    except CantStart as error:
        sys.exit(str(error))
    finally:
        database.close()
    if copy:
        print(f"The tables needed changing, so a copy of your data was saved first. It's in {copy}")


def main() -> None:
    port = backend_port()
    try:
        listener = socket.create_server((HOST, port))
    except OSError:
        sys.exit(
            f"Port {port} is already in use, so Accountable can't start. "
            "It may already be running in another window. Close it there, then try again."
        )
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    prepare(Database(path))
    app = create_app(path, LocalSignIn())
    uvicorn.Server(uvicorn.Config(app, log_level="warning")).run(sockets=[listener])


if __name__ == "__main__":
    main()
