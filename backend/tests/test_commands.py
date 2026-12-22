"""`npm run seed` and `npm run clear`."""

import re
import shutil
import sqlite3
from pathlib import Path

import pytest

from backend import commands, sample_data


@pytest.fixture
def run(monkeypatch, db_path, capsys):
    """Runs a command on the test's database, and returns what it printed."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(db_path))

    def run_command(name: str) -> str:
        commands.main(name)
        return capsys.readouterr().out

    return run_command


def copy_named_in(printed: str) -> Path:
    (path,) = re.findall(r"A copy of your data is in (.+)", printed)
    return Path(path)


def names_in(path: Path) -> list[str]:
    connection = sqlite3.connect(path)
    try:
        return [name for (name,) in connection.execute("SELECT name FROM deals ORDER BY id")]
    finally:
        connection.close()


def test_clear_empties_everything_and_saves_a_copy(sample_api, db_path, run):
    printed = run("clear")
    for address in ("organizations", "contacts", "deals"):
        assert sample_api.read(address) == []
    assert sample_api.read("dashboard")["recent"] == []
    assert "no records" in printed

    copy = copy_named_in(printed)
    assert copy.parent == db_path.parent / "backups"
    assert copy.name == "accountable-2026-12-18-143200.db"
    assert len(names_in(copy)) == len(sample_data.DEALS)


def test_seed_replaces_everything_with_the_sample_data_and_saves_a_copy(api, run):
    api.add("deals", name="My own deal", value=1)
    printed = run("seed")
    names = {deal["name"] for deal in api.read("deals")}
    assert len(names) == len(sample_data.DEALS)
    assert "My own deal" not in names
    assert names_in(copy_named_in(printed)) == ["My own deal"]


def test_two_copies_in_the_same_second_are_both_kept(api, db_path, run):
    api.add("deals", name="My own deal", value=1)
    first, second = copy_named_in(run("clear")), copy_named_in(run("clear"))
    assert (names_in(first), names_in(second)) == (["My own deal"], [])
    assert len(list((db_path.parent / "backups").iterdir())) == 2


@pytest.mark.parametrize("command", ["seed", "clear"])
def test_if_the_copy_fails_nothing_changes(api, run, monkeypatch, command):
    api.add("deals", name="My own deal", value=1)

    def disk_is_full(*_):
        raise OSError("No space left on device")

    monkeypatch.setattr(Path, "rename", disk_is_full)
    with pytest.raises(SystemExit, match="nothing was changed.*No space left"):
        run(command)
    assert [deal["name"] for deal in api.read("deals")] == ["My own deal"]


def test_if_loading_fails_the_old_data_stays(api, db_path, monkeypatch):
    api.add("deals", name="My own deal", value=1)

    def fail(_):
        raise RuntimeError("Something broke")

    monkeypatch.setattr(sample_data, "load", fail)
    with pytest.raises(RuntimeError):
        commands.replace_everything(db_path, with_sample_data=True)
    assert [deal["name"] for deal in api.read("deals")] == ["My own deal"]


@pytest.mark.parametrize(("command", "deals"), [("seed", len(sample_data.DEALS)), ("clear", 0)])
def test_both_work_with_no_database_yet(run, db_path, command, deals):
    printed = run(command)
    assert "nothing to copy" in printed
    assert len(names_in(db_path)) == deals
    assert not (db_path.parent / "backups").exists()


def test_a_copy_can_be_put_back(sample_api, db_path, run):
    copy = copy_named_in(run("clear"))
    restored = db_path.parent / "restored.db"
    shutil.copy(copy, restored)
    assert len(names_in(restored)) == len(sample_data.DEALS)


def teammates(api) -> dict[str, str | None]:
    return {mate["user_id"]: mate["name"] for mate in api.get("/app-settings").json()["teammates"]}


def test_clear_keeps_the_teammates_and_seed_puts_them_back(sample_api, run):
    """C2: so you can still sign in. Seed asks the one without a name for it again."""
    sample_api.sign_in_as("made-up-new")
    sample_api.post("/api/me", json={"name": "Priya Shah"})
    run("clear")
    assert teammates(sample_api)["made-up-new"] == "Priya Shah"
    assert sample_api.read("me") == {"name": "Priya Shah"}

    run("seed")
    assert teammates(sample_api) == {
        "made-up-alex": "Alex Rivera",
        "made-up-jordan": "Jordan Lee",
        "made-up-sam": "Sam Whitfield",
        "made-up-new": None,
    }
    assert sample_api.read("me") == {"name": None}


def test_clear_with_no_database_yet_still_has_the_teammates(run, db_path, api):
    run("clear")
    assert list(teammates(api).values()) == ["Alex Rivera", "Jordan Lee", "Sam Whitfield", None]
