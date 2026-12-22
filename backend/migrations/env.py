"""How Alembic runs the migrations. backend/db.py starts it, with a connection that's already saving.

The migrations run inside the app's own transaction, so they and the sample data are saved together.
On Postgres, row-level security is then turned on for every table that doesn't have it yet.
"""

from alembic import context

from backend.db import protect_every_table
from backend.tables import metadata

connection = context.config.attributes["connection"]
context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
with context.begin_transaction():
    context.run_migrations()
if connection.dialect.name == "postgresql":
    protect_every_table(connection)
