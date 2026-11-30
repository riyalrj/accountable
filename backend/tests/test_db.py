from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, insert, inspect, select
from sqlalchemy.exc import IntegrityError

from accountable import db, settings
from accountable.main import app
from accountable.tables import contacts, deals, organizations

NOW = datetime(2026, 11, 29, 9, 0)


def test_foreign_keys_are_on_for_every_connection(client):
    engine = db.get_engine()
    with engine.connect() as first, engine.connect() as second:
        assert first.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
        assert second.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
        assert first.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"
        assert first.exec_driver_sql("PRAGMA busy_timeout").scalar() == 5000
    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(
            insert(contacts).values(name="Nobody", organization_id=999, status="lead", created_at=NOW, updated_at=NOW)
        )


def test_the_tables_and_indexes_exist(client):
    inspector = inspect(db.get_engine())
    assert set(inspector.get_table_names()) >= {"organizations", "contacts", "deals", "activities", "stage_changes"}
    indexes = {index["name"] for table in inspector.get_table_names() for index in inspector.get_indexes(table)}
    assert indexes >= {
        "ix_organizations_name",
        "ix_contacts_name",
        "ix_contacts_organization_id",
        "ix_deals_name",
        "ix_deals_organization_id",
        "ix_deals_contact_id",
        "ix_deals_stage_position",
        "ix_deals_close_date",
        "ix_activities_contact_id",
        "ix_activities_deal_id",
        "ix_activities_follow_up",
        "ix_stage_changes_deal_id",
    }


def test_the_checks_hold(client):
    with db.get_engine().begin() as connection:
        org_id = connection.execute(
            insert(organizations).values(name="Acme", created_at=NOW, updated_at=NOW).returning(organizations.c.id)
        ).scalar_one()
    bad_rows = [
        {"stage": "sideways", "value": 1, "probability": 10},
        {"stage": "new", "value": -1, "probability": 10},
        {"stage": "new", "value": 1, "probability": 101},
    ]
    for row in bad_rows:
        with pytest.raises(IntegrityError), db.get_engine().begin() as connection:
            connection.execute(
                insert(deals).values(
                    name="Bad",
                    organization_id=org_id,
                    close_date=NOW.date(),
                    position=0,
                    created_at=NOW,
                    updated_at=NOW,
                    **row,
                )
            )


def test_a_missing_database_is_created_with_the_sample_data(db_file: Path):
    assert not db_file.exists()
    with TestClient(app):
        pass
    assert db_file.exists()
    with db.get_engine().connect() as connection:
        assert connection.scalar(select(func.count()).select_from(organizations)) == 15


def test_a_second_start_keeps_the_changes(db_file: Path):
    with TestClient(app) as client:
        assert client.get("/api/meta").status_code == 200
    with db.get_engine().begin() as connection:
        connection.execute(insert(organizations).values(name="Kept Ltd", created_at=NOW, updated_at=NOW))
        connection.execute(organizations.delete().where(organizations.c.name == "Halden Foods"))
    db.dispose_engines()
    with TestClient(app):
        pass
    with db.get_engine().connect() as connection:
        names = set(connection.scalars(select(organizations.c.name)))
    assert "Kept Ltd" in names
    assert "Halden Foods" not in names
    assert len(names) == 15


def test_accountable_db_picks_the_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    chosen = tmp_path / "elsewhere" / "chosen.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(chosen))
    assert settings.db_path() == chosen
    with TestClient(app):
        pass
    assert chosen.exists()


def test_without_accountable_db_the_file_is_in_backend_data(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("ACCOUNTABLE_DB")
    assert settings.db_path() == settings.REPO_ROOT / "backend" / "data" / "accountable.db"
