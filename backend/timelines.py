"""Timelines, newest first: activities and changes of stage together.

Each entry has `by`: the name of who added the activity, or who made the change of stage.
"""

from sqlalchemy import Connection, Select, literal, or_, select

from backend.records import all_rows, one_row
from backend.tables import activities, contacts, deals, people, stage_changes


def activity_entries() -> Select:
    return (
        select(
            literal("activity").label("kind"),
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.happened_at.label("at"),
            activities.c.follow_up_date,
            activities.c.done,
            activities.c.contact_id,
            contacts.c.name.label("contact_name"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
            activities.c.created_at,
            people.c.name.label("by"),
        )
        .join(people, activities.c.created_by == people.c.id)
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .order_by(
            activities.c.happened_at.desc(), activities.c.created_at.desc(), activities.c.id.desc()
        )
    )


def stage_entries() -> Select:
    return (
        select(
            literal("stage_change").label("kind"),
            stage_changes.c.id,
            stage_changes.c.from_stage,
            stage_changes.c.to_stage,
            stage_changes.c.changed_at.label("at"),
            stage_changes.c.deal_id,
            deals.c.name.label("deal_name"),
            stage_changes.c.changed_at.label("created_at"),
            people.c.name.label("by"),
        )
        .join(people, stage_changes.c.changed_by == people.c.id)
        .join(deals, stage_changes.c.deal_id == deals.c.id)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
    )


def newest_first(connection: Connection, *queries: Select) -> list[dict]:
    entries = [entry for query in queries for entry in all_rows(connection, query)]
    return sorted(entries, key=lambda e: (e["at"], e["created_at"], e["id"]), reverse=True)


def of_deal(connection: Connection, id: int) -> list[dict]:
    return newest_first(
        connection,
        activity_entries().where(activities.c.deal_id == id),
        stage_entries().where(stage_changes.c.deal_id == id),
    )


def of_contact(connection: Connection, id: int) -> list[dict]:
    """Their own activities, and everything on the deals they're the main contact for now."""
    return newest_first(
        connection,
        activity_entries().where(or_(activities.c.contact_id == id, deals.c.contact_id == id)),
        stage_entries().where(deals.c.contact_id == id),
    )


def latest(connection: Connection, how_many: int) -> list[dict]:
    queries = (activity_entries().limit(how_many), stage_entries().limit(how_many))
    return newest_first(connection, *queries)[:how_many]


def of_activity(connection: Connection, id: int) -> dict:
    return one_row(connection, activity_entries().where(activities.c.id == id), "activity")


def follow_ups(connection: Connection) -> list[dict]:
    """Follow-ups not done yet, soonest first."""
    to_do = activity_entries().where(
        activities.c.follow_up_date.is_not(None), activities.c.done.is_(False)
    )
    soonest_first = to_do.order_by(None).order_by(activities.c.follow_up_date, activities.c.id)
    return all_rows(connection, soonest_first)
