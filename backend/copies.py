"""Copies of the local app's database, saved before anything changes a lot of it at once.

`npm run seed`, `npm run clear` and a start that has to change the tables all save one first.
"""

import sqlite3
from contextlib import closing
from pathlib import Path

from backend import clock


def save_copy(path: Path) -> Path:
    """Uses SQLite's own backup, which is safe while the app is running. Returns where it is."""
    folder = path.parent / "backups"
    folder.mkdir(exist_ok=True)
    name = f"{path.stem}-{clock.team_time(clock.now()):%Y-%m-%d-%H%M%S}"
    copy = folder / f"{name}.db"
    number = 2
    while copy.exists():
        copy = folder / f"{name}-{number}.db"
        number += 1
    unfinished = copy.with_suffix(".unfinished")
    try:
        with (
            closing(sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)) as source,
            closing(sqlite3.connect(unfinished)) as target,
        ):
            source.backup(target)
        unfinished.rename(copy)
    finally:
        unfinished.unlink(missing_ok=True)
    return copy
