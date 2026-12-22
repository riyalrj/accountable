"""People, and who added and changed each record.

With none of Accountable's tables, this makes all six. With the five from before there was sign-in,
it reads every row, drops the tables, makes the new ones and puts the rows back, credited to Alex
Rivera. Alembic's usual way of changing a SQLite table loses rows that link to the one it rebuilds,
so it isn't used here.

The tables are copied into this file as they were then, so it does the same thing after tables.py
changes.
"""

from alembic import op
from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    column,
    insert,
    inspect,
    or_,
    select,
    text,
)

from backend import clock

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
OPEN_STAGES = STAGES[:4]
# The made-up teammates, as they were when this was written. The old records were Alex Rivera's.
TEAMMATES = [
    ("made-up-alex", "Alex Rivera"),
    ("made-up-jordan", "Jordan Lee"),
    ("made-up-sam", "Sam Whitfield"),
]
OLD_TABLES = ["organizations", "contacts", "deals", "activities", "stage_changes"]

new = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_name)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "pk": "pk_%(table_name)s",
    }
)


def link(name: str, to: str, when_deleted: str) -> Column:
    return Column(name, ForeignKey(f"{to}.id", ondelete=when_deleted), index=True)


def person(name: str) -> Column:
    return Column(name, ForeignKey("people.id"), nullable=False, index=True)


def who_and_when() -> list[Column]:
    return [
        Column("created_at", String, nullable=False),
        person("created_by"),
        Column("updated_at", String, nullable=False),
        person("updated_by"),
    ]


people = Table(
    "people",
    new,
    Column("id", Integer, primary_key=True),
    Column("user_id", String, nullable=False, unique=True),
    Column("name", String, nullable=False),
    Column("created_at", String, nullable=False),
    sqlite_autoincrement=True,
)
Table(
    "organizations",
    new,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", String),
    *who_and_when(),
    sqlite_autoincrement=True,
)
Table(
    "contacts",
    new,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    link("organization_id", "organizations", "SET NULL"),
    Column("status", String, nullable=False),
    *who_and_when(),
    CheckConstraint(column("status").in_(["lead", "qualified", "customer"]), name="status"),
    sqlite_autoincrement=True,
)
Table(
    "deals",
    new,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    link("organization_id", "organizations", "SET NULL"),
    link("contact_id", "contacts", "SET NULL"),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", String),
    Column("position", Integer, nullable=False),
    *who_and_when(),
    CheckConstraint(column("stage").in_(STAGES), name="stage"),
    CheckConstraint(column("value").between(0, 999_999_999), name="value"),
    CheckConstraint(column("probability").between(0, 100), name="probability"),
    CheckConstraint(
        or_(column("stage").in_(OPEN_STAGES), column("close_date").is_not(None)),
        name="closed_on",
    ),
    CheckConstraint(or_(column("stage") != "Won", column("probability") == 100), name="won"),
    CheckConstraint(or_(column("stage") != "Lost", column("probability") == 0), name="lost"),
    sqlite_autoincrement=True,
)
Table(
    "activities",
    new,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    link("contact_id", "contacts", "CASCADE"),
    link("deal_id", "deals", "CASCADE"),
    Column("description", String, nullable=False),
    Column("happened_at", String, nullable=False),
    Column("follow_up_date", String),
    Column("done", Boolean, nullable=False, default=False),
    *who_and_when(),
    CheckConstraint(column("type").in_(["note", "call", "email"]), name="type"),
    CheckConstraint(
        column("contact_id").is_(None) != column("deal_id").is_(None), name="one_record"
    ),
    CheckConstraint(
        or_(column("follow_up_date").is_not(None), column("done", Boolean).is_(False)),
        name="done_needs_a_date",
    ),
    sqlite_autoincrement=True,
)
Table(
    "stage_changes",
    new,
    Column("id", Integer, primary_key=True),
    link("deal_id", "deals", "CASCADE"),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", String, nullable=False),
    person("changed_by"),
    Column("before", JSON(none_as_null=True)),
    sqlite_autoincrement=True,
)


def old_tables() -> MetaData:
    """The five tables from before there was sign-in, with only what's needed to read and drop them."""
    old = MetaData()
    Table("organizations", old, Column("id", Integer, primary_key=True))
    Table(
        "contacts",
        old,
        Column("id", Integer, primary_key=True),
        Column("organization_id", ForeignKey("organizations.id")),
    )
    Table(
        "deals",
        old,
        Column("id", Integer, primary_key=True),
        Column("organization_id", ForeignKey("organizations.id")),
        Column("contact_id", ForeignKey("contacts.id")),
    )
    Table(
        "activities",
        old,
        Column("id", Integer, primary_key=True),
        Column("contact_id", ForeignKey("contacts.id")),
        Column("deal_id", ForeignKey("deals.id")),
    )
    Table(
        "stage_changes",
        old,
        Column("id", Integer, primary_key=True),
        Column("deal_id", ForeignKey("deals.id")),
    )
    return old


def upgrade() -> None:
    connection = op.get_bind()
    there = set(inspect(connection).get_table_names())
    if not there.intersection(OLD_TABLES):
        new.create_all(connection)
        return
    if connection.dialect.name != "sqlite":
        raise RuntimeError("Only the local app's SQLite file can have tables from before sign-in.")

    rows = {name: read_every_row(connection, name) for name in OLD_TABLES}
    counters = dict(connection.execute(text("SELECT name, seq FROM sqlite_sequence")).all())
    old_tables().drop_all(connection)
    new.create_all(connection)
    put_back(connection, rows)
    for name in OLD_TABLES:
        connection.execute(text("DELETE FROM sqlite_sequence WHERE name = :name"), {"name": name})
        if name in counters:
            connection.execute(
                text("INSERT INTO sqlite_sequence (name, seq) VALUES (:name, :seq)"),
                {"name": name, "seq": counters[name]},
            )


def read_every_row(connection: Connection, name: str) -> list[dict]:
    """Every column, with JSON and true or false read the way the new table writes them."""
    table = new.tables[name]
    old_columns = {column["name"] for column in inspect(connection).get_columns(name)}
    query = select(*(column for column in table.c if column.name in old_columns))
    return [dict(row) for row in connection.execute(query.order_by(table.c.id)).mappings()]


def put_back(connection: Connection, rows: dict[str, list[dict]]) -> None:
    now = clock.stamp(clock.now())
    teammates = [{"user_id": id, "name": name, "created_at": now} for id, name in TEAMMATES]
    connection.execute(insert(people), teammates)
    alex = connection.scalar(select(people.c.id).where(people.c.user_id == "made-up-alex"))
    for name in OLD_TABLES:
        if name == "stage_changes":
            credited = [row | {"changed_by": alex} for row in rows[name]]
        else:
            credited = [
                row | {"created_by": alex, "updated_at": row["created_at"], "updated_by": alex}
                for row in rows[name]
            ]
        if credited:
            connection.execute(insert(new.tables[name]), credited)


def downgrade() -> None:
    raise NotImplementedError("Put back the copy that was saved before the upgrade.")
