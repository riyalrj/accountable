"""Where the database is and which port to use. Environment variables can change both."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def db_path() -> Path:
    """The database file. A relative path is worked out from the repo root."""
    return REPO_ROOT / os.environ.get("ACCOUNTABLE_DB", "data/accountable.db")


def backend_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_BACKEND_PORT", "8000"))
