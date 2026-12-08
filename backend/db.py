"""The database: engine, connection settings and the six tables (spec 3.3).

SQLite-only settings live in the connection hook, so the move to Postgres
later is a change of connection.
"""

from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    inspect,
)

from backend import settings

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False, index=True),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False, index=True),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("status", String(20), nullable=False, index=True),
    *_timestamps(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False, index=True),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False, index=True),
    Column("position", Float, nullable=False),
    *_timestamps(),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(10), nullable=False),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="CASCADE"),
        index=True,
    ),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        index=True,
    ),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    *_timestamps(),
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)",
        name="ck_activities_one_parent",
    ),
    Index("ix_activities_done_follow_up", "done", "follow_up_date"),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("from_stage", String(20), nullable=False),
    Column("to_stage", String(20), nullable=False),
    Column("changed_at", DateTime, nullable=False, index=True),
    *_timestamps(),
)

status_changes = Table(
    "status_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("from_status", String(20), nullable=False),
    Column("to_status", String(20), nullable=False),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("deal_name", String(200)),
    Column("changed_at", DateTime, nullable=False, index=True),
    *_timestamps(),
)

# Children first, for clearing every table.
ALL_TABLES_CHILDREN_FIRST = [
    status_changes,
    stage_changes,
    activities,
    deals,
    contacts,
    organizations,
]

_engines: dict[str, Engine] = {}


def _on_connect(dbapi_connection, _record) -> None:
    # Take transaction control away from the sqlite3 module, so BEGIN is
    # emitted by the "begin" hook below (SQLAlchemy's documented recipe).
    dbapi_connection.isolation_level = None
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")
    cursor.execute("PRAGMA journal_mode = WAL")
    cursor.execute("PRAGMA busy_timeout = 5000")
    cursor.close()


def _on_begin(conn: Connection) -> None:
    # Writers take the write lock up front, so they wait (busy_timeout)
    # instead of failing when another connection is writing.
    if conn.get_execution_options().get("write"):
        conn.exec_driver_sql("BEGIN IMMEDIATE")
    else:
        conn.exec_driver_sql("BEGIN")


def engine() -> Engine:
    """The engine for the database that the settings point at now."""
    path = settings.db_path()
    key = str(path)
    found = _engines.get(key)
    if found is None:
        path.parent.mkdir(parents=True, exist_ok=True)
        found = create_engine(
            f"sqlite:///{path.as_posix()}",
            connect_args={"check_same_thread": False},
        )
        event.listen(found, "connect", _on_connect)
        event.listen(found, "begin", _on_begin)
        _engines[key] = found
    return found


def dispose_all() -> None:
    """Close every pooled connection, so database files can be removed."""
    for found in _engines.values():
        found.dispose()
    _engines.clear()


@contextmanager
def transaction(write: bool = True) -> Generator[Connection]:
    """One transaction: committed at the end, rolled back on any error."""
    with engine().connect() as conn:
        conn.execution_options(write=write)
        with conn.begin():
            yield conn


def tables_exist() -> bool:
    return inspect(engine()).has_table("organizations")


def create_tables() -> None:
    metadata.create_all(engine())


def init(seed_when_new: bool = True) -> bool:
    """Create the tables if the database is new, and seed it (R-RUN-4).

    Returns True when the database was new.
    """
    if tables_exist():
        return False
    create_tables()
    if seed_when_new:
        from backend import seed

        seed.load()
    return True


def database_file() -> Path:
    return settings.db_path()
