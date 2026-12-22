"""`npm run seed` and `npm run clear`. Both save a copy of the data before changing anything.

They only ever change the local app's SQLite file, and never read the Supabase settings.
"""

import sqlite3
import sys
from pathlib import Path

from sqlalchemy import delete, insert, select
from sqlalchemy.exc import SQLAlchemyError

from backend import clock, sample_data
from backend.copies import save_copy
from backend.db import CantStart, Database, Tables, tables_in, upgrade
from backend.settings import db_path
from backend.tables import RECORDS, people


def replace_everything(path: Path, with_sample_data: bool) -> None:
    """In one transaction, so if anything fails the old data stays.

    Clearing keeps the made-up teammates, so you can still sign in. Loading the sample data puts
    them back as they were, so the one without a name is asked for it again.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    database = Database(path)
    try:
        with database.write() as connection:
            if tables_in(connection) is not Tables.CURRENT:
                upgrade(connection)
            for table in reversed(RECORDS):
                connection.execute(delete(table))
            if with_sample_data:
                connection.execute(delete(people))
                sample_data.load(connection)
            else:
                there = set(connection.scalars(select(people.c.user_id)))
                now = clock.stamp(clock.now())
                missing = [
                    {"user_id": id, "name": name, "created_at": now}
                    for id, name in sample_data.TEAMMATES
                    if id not in there
                ]
                if missing:
                    connection.execute(insert(people), missing)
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
    except (OSError, SQLAlchemyError, CantStart) as error:
        sys.exit(f"The data couldn't be replaced, so nothing was changed. ({error})")
    now_has = "the sample data" if command == "seed" else "no records"
    print(f"Accountable now has {now_has}. If it's open, refresh the browser.")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in ("seed", "clear"):
        sys.exit("Use `npm run seed` or `npm run clear`.")
    main(sys.argv[1])
