"""Reading, adding and checking records, the same way for every kind, and who did what."""

from sqlalchemy import Connection, Select, Table, insert, select

from backend import clock
from backend.errors import missing, wrong
from backend.tables import contacts, deals, organizations, people

LINKS = {"organization_id": organizations, "contact_id": contacts, "deal_id": deals}


def all_rows(connection: Connection, query: Select) -> list[dict]:
    return [dict(row) for row in connection.execute(query).mappings()]


def one_row(connection: Connection, query: Select, kind: str) -> dict:
    row = connection.execute(query).mappings().one_or_none()
    if row is None:
        raise missing(kind)
    return dict(row)


def find(connection: Connection, table: Table, id: int) -> dict:
    kind = "activity" if table.name == "activities" else table.name.removesuffix("s")
    return one_row(connection, select(table).where(table.c.id == id), kind)


def add_row(connection: Connection, table: Table, values: dict) -> int:
    """Returns the new row's id."""
    added = insert(table).values(values).returning(table.c.id)
    return connection.execute(added).scalar_one()


def check_links(connection: Connection, values: dict) -> None:
    """Refuses a link to a record that's gone, such as one deleted in another tab."""
    gone = {}
    for field, table in LINKS.items():
        id = values.get(field)
        if id is not None and not connection.scalar(select(table.c.id).where(table.c.id == id)):
            gone[field] = "This one has been deleted. Choose another."
    if gone:
        raise wrong(gone)


def added_by(person: int) -> dict:
    """The columns for a new record. Whoever added it is the last to have changed it."""
    now = clock.stamp(clock.now())
    return {"created_at": now, "created_by": person, "updated_at": now, "updated_by": person}


def changed_by(person: int) -> dict:
    """The columns for a record that has changed."""
    return {"updated_at": clock.stamp(clock.now()), "updated_by": person}


def what_changed(record: dict, values: dict) -> dict:
    """Only the values that differ from what's there, so saving with nothing changed doesn't count."""
    return {field: value for field, value in values.items() if record[field] != value}


def with_names(query: Select, table: Table) -> Select:
    """Adds the names of who added each record and who last changed it."""
    added, changed = people.alias("added_by"), people.alias("changed_by")
    return (
        query.add_columns(
            added.c.name.label("created_by_name"), changed.c.name.label("updated_by_name")
        )
        .join(added, table.c.created_by == added.c.id)
        .join(changed, table.c.updated_by == changed.c.id)
    )
