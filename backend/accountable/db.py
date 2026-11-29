"""The database engine, and one transaction for each request."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, create_engine, event, inspect

from accountable import settings
from accountable.tables import metadata

_engines: dict[str, Engine] = {}


def _on_connect(dbapi_connection, _record) -> None:
    # SQLAlchemy emits BEGIN itself (see _on_begin), so the driver must not.
    dbapi_connection.isolation_level = None
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")
    cursor.execute("PRAGMA journal_mode = WAL")
    cursor.execute("PRAGMA busy_timeout = 5000")
    cursor.close()


def _on_begin(connection: Connection) -> None:
    # Writes take the write lock at the start, so a reset running alongside makes them
    # wait (up to the busy timeout) rather than fail halfway through.
    mode = connection.get_execution_options().get("sqlite_begin", "DEFERRED")
    connection.exec_driver_sql(f"BEGIN {mode}")


def get_engine() -> Engine:
    path = settings.db_path()
    key = str(path)
    if key not in _engines:
        path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
        event.listen(engine, "connect", _on_connect)
        event.listen(engine, "begin", _on_begin)
        _engines[key] = engine
    return _engines[key]


def dispose_engines() -> None:
    """Closes every pooled connection, so the files can be deleted (used by the tests)."""
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def write_connection(engine: Engine | None = None) -> Connection:
    """A connection whose transactions start with BEGIN IMMEDIATE."""
    return (engine or get_engine()).connect().execution_options(sqlite_begin="IMMEDIATE")


def tables_exist(connection: Connection) -> bool:
    return inspect(connection).has_table("organizations")


def create_tables(connection: Connection) -> None:
    metadata.create_all(connection)


def connection(request: Request) -> Iterator[Connection]:
    """One transaction for each request. Reads use a plain BEGIN, changes BEGIN IMMEDIATE."""
    reading = request.method in ("GET", "HEAD")
    conn = get_engine().connect() if reading else write_connection()
    with conn:
        with conn.begin():
            yield conn


# scope="function" commits before the response goes out, so the next request sees the change.
Conn = Annotated[Connection, Depends(connection, scope="function")]
