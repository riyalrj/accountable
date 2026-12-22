"""Who's asking, and giving a name the first time someone signs in.

app.py has already checked the token, and put the person's id from it in `request.state.user_id`.
Nothing in a request can say who it's from.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy import Connection, select

from backend import clock
from backend.db import Db
from backend.errors import ApiError
from backend.records import add_row
from backend.schemas import GivenName
from backend.tables import people

router = APIRouter(prefix="/me")


def their(column, request: Request, connection: Connection):
    return connection.scalar(select(column).where(people.c.user_id == request.state.user_id))


def me(request: Request, db: Db) -> int:
    """The signed-in person's id in `people`. Refused until they've given their name."""
    with db.read() as connection:
        id = their(people.c.id, request, connection)
    if id is None:
        raise ApiError(403, "Give your name before carrying on.")
    return id


# What a route asks for to credit what it does to the person signed in
Me = Annotated[int, Depends(me)]


@router.get("")
def read_me(request: Request, db: Db):
    with db.read() as connection:
        return {"name": their(people.c.name, request, connection)}


@router.post("")
def give_name(given: GivenName, request: Request, db: Db):
    """The first name given stays, such as when two tabs both ask."""
    with db.write() as connection:
        name = their(people.c.name, request, connection)
        if name is None:
            name = given.name
            values = {"user_id": request.state.user_id, "name": name}
            add_row(connection, people, values | {"created_at": clock.stamp(clock.now())})
        return {"name": name}
