"""Where the database lives. ACCOUNTABLE_DB is read here and nowhere else."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "backend" / "data" / "accountable.db"


def db_path() -> Path:
    """The database file: ACCOUNTABLE_DB if set, otherwise backend/data/accountable.db."""
    value = os.environ.get("ACCOUNTABLE_DB")
    if not value:
        return DEFAULT_DB
    path = Path(value)
    return path if path.is_absolute() else (Path.cwd() / path).resolve()
