"""The local app's made-up teammates, and its way of signing in with no password.

Only `npm run dev` and the tests use this. The browser sends the chosen teammate's id in place of a
token. Supabase gives out UUIDs, so it can never give one of these ids, and the shared app refuses
them like any other wrong token.
"""

from typing import TYPE_CHECKING

from sqlalchemy import select

from backend.tables import people

if TYPE_CHECKING:
    # sample_data uses these names, and db.py uses sample_data.
    from backend.db import Database

ALEX = "made-up-alex"
NEW = "made-up-new"
# With the names the sample data gives them. The last one hasn't given a name yet.
TEAMMATES: dict[str, str | None] = {
    ALEX: "Alex Rivera",
    "made-up-jordan": "Jordan Lee",
    "made-up-sam": "Sam Whitfield",
    NEW: None,
}


class LocalSignIn:
    def user_id(self, token: str) -> str | None:
        return token if token in TEAMMATES else None

    def settings(self, database: "Database") -> dict:
        """The teammates for the sign-in screen, each with the name they have now."""
        with database.read() as connection:
            named = dict(
                connection.execute(
                    select(people.c.user_id, people.c.name).where(people.c.user_id.in_(TEAMMATES))
                ).all()
            )
        return {"teammates": [{"user_id": id, "name": named.get(id)} for id in TEAMMATES]}
