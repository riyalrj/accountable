"""Settings, read from environment variables each time they're used.

Reading at call time (not at import) lets the tests point the app at their
own database before anything connects (R-RUN-7).
"""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "data" / "accountable.db"


def db_path() -> Path:
    value = os.environ.get("ACCOUNTABLE_DB", "").strip()
    if not value:
        return DEFAULT_DB
    path = Path(value)
    return path if path.is_absolute() else ROOT / path


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))
