"""The settings for this computer, and the team's time zone. Environment variables can change them.

The Supabase settings aren't here. Only `backend/shared.py` reads those, so the local app and the
tests can't reach Supabase.
"""

import os
from pathlib import Path
from zoneinfo import ZoneInfo

REPO_ROOT = Path(__file__).resolve().parent.parent

# The team's time zone decides what day it is for everyone.
TEAM_TIME_ZONE = "Asia/Kolkata"


def db_path() -> Path:
    """The local app's database file. A relative path is worked out from the repo root."""
    return REPO_ROOT / os.environ.get("ACCOUNTABLE_DB", "data/accountable.db")


def backend_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_BACKEND_PORT", "8000"))


def time_zone() -> ZoneInfo:
    return ZoneInfo(os.environ.get("ACCOUNTABLE_TIME_ZONE", TEAM_TIME_ZONE))
