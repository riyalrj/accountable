"""Reading, adding and checking records, the same way for every kind."""

from sqlalchemy import Connection, Select, Table, insert, select

from backend.errors import missing, wrong
from backend.tables import contacts, deals, organizations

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
