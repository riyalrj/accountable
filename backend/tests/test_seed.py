import itertools
from datetime import date, timedelta

import pytest
from sqlalchemy import func, insert, select

from accountable import clock, db, rules, seed
from accountable.tables import activities, contacts, deals, organizations, stage_changes

from .conftest import TODAY


def count(connection, table, *where) -> int:
    return connection.scalar(select(func.count()).select_from(table).where(*where))


def follow_up_counts(connection, today: date) -> tuple[int, int]:
    open_follow_up = activities.c.done.is_(False)
    overdue = count(connection, activities, open_follow_up, activities.c.follow_up_date < today)
    coming = count(
        connection,
        activities,
        open_follow_up,
        activities.c.follow_up_date >= today,
        activities.c.follow_up_date <= today + timedelta(days=7),
    )
    return overdue, coming


def late_count(connection, today: date) -> int:
    return count(connection, deals, deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < today)


def snapshot(connection) -> dict:
    return {
        "organizations": connection.execute(
            select(organizations.c.name, organizations.c.industry).order_by(organizations.c.id)
        ).all(),
        "contacts": connection.execute(
            select(contacts.c.name, contacts.c.email, contacts.c.status).order_by(contacts.c.id)
        ).all(),
        "deals": connection.execute(
            select(deals.c.name, deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date).order_by(
                deals.c.id
            )
        ).all(),
        "activities": connection.execute(
            select(activities.c.type, activities.c.description, activities.c.follow_up_date).order_by(activities.c.id)
        ).all(),
    }


@pytest.fixture
def seeded():
    seed.reset()
    with db.get_engine().connect() as connection:
        yield connection


def test_the_counts_are_within_the_spec(seeded):
    assert count(seeded, organizations) == 15
    assert seeded.scalar(select(func.count(func.distinct(organizations.c.industry)))) == 6

    assert 45 <= count(seeded, contacts) <= 55
    statuses = dict(seeded.execute(select(contacts.c.status, func.count()).group_by(contacts.c.status)).all())
    assert 17 <= statuses["lead"] <= 23 and 10 <= statuses["qualified"] <= 14 and 15 <= statuses["customer"] <= 21
    no_org = count(seeded, contacts, contacts.c.organization_id.is_(None))
    assert 2 <= no_org <= 5
    assert count(seeded, contacts, contacts.c.organization_id.is_(None), contacts.c.status != "lead") == 0

    assert 40 <= count(seeded, deals) <= 50
    stages = dict(seeded.execute(select(deals.c.stage, func.count()).group_by(deals.c.stage)).all())
    assert set(stages) == set(rules.STAGE_KEYS)
    assert late_count(seeded, TODAY) == 4

    assert 140 <= count(seeded, activities) <= 160
    assert {t for (t,) in seeded.execute(select(activities.c.type).distinct())} == set(rules.ACTIVITY_TYPES)
    assert follow_up_counts(seeded, TODAY) == (5, 6)
    assert (
        count(seeded, activities, activities.c.follow_up_date > TODAY + timedelta(days=7), activities.c.done.is_(False))
        >= 2
    )
    assert count(seeded, activities, activities.c.follow_up_date.is_not(None), activities.c.done.is_(True)) >= 3
    assert count(seeded, activities, activities.c.contact_id.is_not(None)) > 30
    assert count(seeded, activities, activities.c.deal_id.is_not(None)) > 30


def test_two_resets_give_the_same_data():
    seed.reset()
    with db.get_engine().connect() as connection:
        first = snapshot(connection)
    seed.reset()
    with db.get_engine().connect() as connection:
        second = snapshot(connection)
    assert first == second


@pytest.mark.parametrize("today", [date(2027, 3, 1), date(2026, 1, 31), date(2028, 2, 29)])
def test_other_days_give_the_same_late_deals_and_follow_ups(today):
    clock.set_today(today)
    seed.reset()
    with db.get_engine().connect() as connection:
        assert late_count(connection, today) == 4
        assert follow_up_counts(connection, today) == (5, 6)
        # Nothing closes, changes stage or happens after today.
        assert count(connection, deals, deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date > today) == 0
        latest_change = connection.execute(select(func.max(stage_changes.c.changed_at))).scalar_one()
        assert latest_change.date() <= today
        assert connection.execute(select(func.max(activities.c.occurred_at))).scalar_one().date() <= today


def test_the_records_follow_the_rules(seeded):
    won_contacts = (
        seeded.execute(
            select(contacts.c.status)
            .select_from(deals.join(contacts, deals.c.contact_id == contacts.c.id))
            .where(deals.c.stage == "won")
        )
        .scalars()
        .all()
    )
    assert won_contacts and set(won_contacts) == {"customer"}

    mismatched = seeded.scalar(
        select(func.count())
        .select_from(deals.join(contacts, deals.c.contact_id == contacts.c.id))
        .where(deals.c.organization_id != contacts.c.organization_id)
    )
    assert mismatched == 0

    for deal in seeded.execute(select(deals.c.id, deals.c.stage, deals.c.created_at)).all():
        history = seeded.execute(
            select(stage_changes.c.from_stage, stage_changes.c.to_stage, stage_changes.c.changed_at)
            .where(stage_changes.c.deal_id == deal.id)
            .order_by(stage_changes.c.changed_at, stage_changes.c.id)
        ).all()
        assert history[0].from_stage is None
        assert history[0].changed_at == deal.created_at
        assert history[-1].to_stage == deal.stage
        for before, after in itertools.pairwise(history):
            assert after.from_stage == before.to_stage


def test_some_closed_deals_closed_more_than_90_days_ago(seeded):
    cutoff = TODAY - timedelta(days=90)
    for stage in ("won", "lost"):
        assert count(seeded, deals, deals.c.stage == stage, deals.c.close_date < cutoff) >= 1
        assert count(seeded, deals, deals.c.stage == stage, deals.c.close_date >= cutoff) >= 1
    # Won and lost deals are spread over the past 12 months.
    first_month = date(TODAY.year - 1, TODAY.month + 1, 1) if TODAY.month < 12 else date(TODAY.year, 1, 1)
    months = seeded.scalars(
        select(func.strftime("%Y-%m", deals.c.close_date))
        .distinct()
        .where(deals.c.stage == "won", deals.c.close_date >= first_month)
    ).all()
    assert len(months) >= 10


def test_every_email_uses_an_example_domain(seeded):
    emails = seeded.scalars(select(contacts.c.email).where(contacts.c.email.is_not(None))).all()
    assert emails
    for email in emails:
        domain = email.split("@")[1]
        assert domain in ("example.com", "example.org", "example.net") or domain.endswith(
            (".example.com", ".example.org", ".example.net", ".example")
        ), email


def add_extra_org():
    now = clock.now()
    with db.get_engine().begin() as connection:
        connection.execute(insert(organizations).values(name="Added By Hand", created_at=now, updated_at=now))


def extra_org_exists() -> bool:
    with db.get_engine().connect() as connection:
        return count(connection, organizations, organizations.c.name == "Added By Hand") == 1


def test_yes_resets(monkeypatch, capsys):
    seed.reset()
    add_extra_org()
    monkeypatch.setattr("builtins.input", lambda question: "yes")
    assert seed.main([]) == 0
    assert not extra_org_exists()
    assert "sample data is back" in capsys.readouterr().out


@pytest.mark.parametrize("answer", ["no", "y", "", "YES please"])
def test_anything_but_yes_cancels(monkeypatch, capsys, answer):
    seed.reset()
    add_extra_org()
    questions = []
    monkeypatch.setattr("builtins.input", lambda question: questions.append(question) or answer)
    assert seed.main([]) == 0
    assert extra_org_exists()
    assert questions == ["This replaces all your data with the sample data. Type yes to continue: "]
    assert "Cancelled. Nothing was changed." in capsys.readouterr().out


def test_no_answer_at_all_cancels(monkeypatch):
    seed.reset()
    add_extra_org()

    def closed_input(question):
        raise EOFError

    monkeypatch.setattr("builtins.input", closed_input)
    assert seed.main([]) == 0
    assert extra_org_exists()


def test_yes_flag_skips_the_question(monkeypatch):
    seed.reset()
    add_extra_org()

    def no_questions(question):
        raise AssertionError("asked a question")

    monkeypatch.setattr("builtins.input", no_questions)
    assert seed.main(["--yes"]) == 0
    assert not extra_org_exists()


def test_a_reset_works_while_another_connection_has_the_database_open():
    seed.reset()
    add_extra_org()
    engine = db.get_engine()
    with engine.connect() as reader:
        with reader.begin():
            assert count(reader, organizations) == 16
            seed.reset()
            # The reader keeps its own snapshot until its transaction ends.
            assert count(reader, organizations) == 16
        assert count(reader, organizations) == 15
    assert not extra_org_exists()


def test_the_speed_test_data_has_the_sizes_from_concern_7():
    seed.reset(speed_test_data=True)
    with db.get_engine().connect() as connection:
        assert count(connection, organizations) == 500
        assert count(connection, contacts) == 1500
        assert count(connection, deals) == 1000
        assert 350 <= count(connection, deals, deals.c.stage.in_(rules.OPEN_STAGES)) <= 450
        assert count(connection, activities) == 2000
