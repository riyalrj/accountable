"""The connection to the database, and what happens the first time the app starts."""

import threading
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import URL, Connection, create_engine, event, inspect

from backend import sample_data
from backend.tables import metadata


class Database:
    def __init__(self, path: Path):
        # With autocommit off, making the tables and filling them succeed or fail together.
        self._engine = create_engine(
            URL.create("sqlite", database=str(path)), connect_args={"autocommit": False}
        )
        event.listen(self._engine, "connect", _protect_links)
        self._writing = threading.Lock()

    def read(self) -> Connection:
        return self._engine.connect()

    @contextmanager
    def write(self) -> Generator[Connection]:
        """Everything done with this connection is saved together, or not at all.

        Only one at a time, so two quick moves can't mix up the order of the cards.
        """
        with self._writing, self._engine.begin() as connection:
            yield connection

    def prepare(self) -> None:
        """Makes the tables and adds the sample data, only if there's no database yet."""
        with self.write() as connection:
            if not inspect(connection).get_table_names():
                metadata.create_all(connection)
                sample_data.load(connection)

    def close(self) -> None:
        self._engine.dispose()


def _protect_links(connection, _) -> None:
    """SQLite leaves foreign keys off for each new connection, and ignores the setting if it's sent
    inside a transaction, so autocommit is on for this one line."""
    connection.autocommit = True
    connection.execute("PRAGMA foreign_keys=ON")
    connection.autocommit = False


def get_database(request: Request) -> Database:
    return request.app.state.database


Db = Annotated[Database, Depends(get_database)]
