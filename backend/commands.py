"""`npm run seed` and `npm run clear`. Both save a copy of the data before changing anything."""

import sqlite3
import sys
from contextlib import closing
from pathlib import Path

from sqlalchemy import delete, inspect
from sqlalchemy.exc import SQLAlchemyError

from backend import clock, sample_data
from backend.db import Database
from backend.settings import db_path
from backend.tables import metadata


def save_copy(path: Path) -> Path:
    """Uses SQLite's own backup, which is safe while the app is running."""
    folder = path.parent / "backups"
    folder.mkdir(exist_ok=True)
    name = f"{path.stem}-{clock.now().astimezone():%Y-%m-%d-%H%M%S}"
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


def replace_everything(path: Path, with_sample_data: bool) -> None:
    """In one transaction, so if anything fails the old data stays."""
    path.parent.mkdir(parents=True, exist_ok=True)
    database = Database(path)
    try:
        with database.write() as connection:
            if not inspect(connection).get_table_names():
                metadata.create_all(connection)
            for table in reversed(metadata.sorted_tables):
                connection.execute(delete(table))
            if with_sample_data:
                sample_data.load(connection)
    finally:
        database.close()


def main(command: str) -> None:
    path = db_path().resolve()
    if path.exists():
        try:
            copy = save_copy(path)
        except (OSError, sqlite3.Error) as error:
            sys.exit(f"A copy of your data couldn't be saved, so nothing was changed. ({error})")
        print(f"A copy of your data is in {copy}")
    else:
        print("There was no data yet, so there was nothing to copy.")

    try:
        replace_everything(path, with_sample_data=command == "seed")
    except (OSError, SQLAlchemyError) as error:
        sys.exit(f"The data couldn't be replaced, so nothing was changed. ({error})")
    now_has = "the sample data" if command == "seed" else "no records"
    print(f"Accountable now has {now_has}. If it's open, refresh the browser.")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("seed", "clear"):
        sys.exit("Use `npm run seed` or `npm run clear`.")
    main(sys.argv[1])
