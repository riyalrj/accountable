"""Starts the backend, with `python -m backend`. `npm run dev` does this."""

import socket
import sys

import uvicorn

from backend.app import create_app
from backend.settings import backend_port, db_path

# Only this computer can connect. There's no sign-in, so the network mustn't reach it.
HOST = "127.0.0.1"


def main() -> None:
    port = backend_port()
    try:
        listener = socket.create_server((HOST, port))
    except OSError:
        sys.exit(
            f"Port {port} is already in use, so Accountable can't start. "
            "It may already be running in another window. Close it there, then try again."
        )
    server = uvicorn.Server(uvicorn.Config(create_app(db_path()), log_level="warning"))
    server.run(sockets=[listener])


if __name__ == "__main__":
    main()
