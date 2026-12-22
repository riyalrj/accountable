"""The three Supabase settings, read and checked for the shared app.

Only `backend/shared.py` uses this, so nothing else can reach Supabase. A message names the setting
that's wrong, and never prints its value.
"""

import os
import re
from collections.abc import Mapping
from typing import NamedTuple
from urllib.parse import urlsplit

NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
# Parts of the examples in the course's instructions
EXAMPLE_PARTS = ("abcdefghijklmnopqrst", "your-database-password", "YOUR-PASSWORD", "your-key")
PROJECT_URL = re.compile(r"https://[a-z0-9]+\.supabase\.co/?")


class SharedSettings(NamedTuple):
    database_url: str
    supabase_url: str
    publishable_key: str


class WrongSettings(Exception):
    """One line for each setting that's missing or can't be right."""


def read(environ: Mapping[str, str] = os.environ) -> SharedSettings:
    values = {name: environ.get(name, "").strip() for name in NAMES}
    problems = [problem for name in NAMES if (problem := check(name, values[name]))]
    if problems:
        raise WrongSettings("\n".join(problems))
    return SharedSettings(*(values[name] for name in NAMES))


def check(name: str, value: str) -> str | None:
    """What's wrong with a setting, or None."""
    if not value:
        return f"{name} is missing. Add it to .env, or to the service's settings in Render."
    if any(part in value for part in EXAMPLE_PARTS):
        return f"{name} still has part of the example in it. Use your own value from Supabase."
    if name == "DATABASE_URL":
        return check_database_url(value)
    if name == "SUPABASE_URL" and not PROJECT_URL.fullmatch(value):
        return "SUPABASE_URL should look like https://your-project-ref.supabase.co."
    if name == "SUPABASE_PUBLISHABLE_KEY":
        if value.startswith("sb_secret_"):
            return (
                "SUPABASE_PUBLISHABLE_KEY is a secret key, which must never reach the browser. "
                "Use the publishable key."
            )
        if not value.startswith("sb_publishable_"):
            return "SUPABASE_PUBLISHABLE_KEY should start with sb_publishable_."
    return None


def check_database_url(value: str) -> str | None:
    shape = "DATABASE_URL should look like postgresql://user:password@host:5432/postgres."
    try:
        parts = urlsplit(value)
        has_everything = parts.scheme in ("postgresql", "postgres") and parts.password
        has_everything = has_everything and parts.hostname
    except ValueError:
        return shape
    return None if has_everything else shape
