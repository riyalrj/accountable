"""R2: the shared app checks its three Supabase settings, and says which one is wrong.

The made-up keys and passwords are made as the tests run, so the secret scan has none to find.
"""

import secrets
from urllib.parse import quote

import pytest

from backend import shared
from backend.db import postgres_url
from backend.shared_settings import NAMES, WrongSettings, check, read


def made_up(start: str = "") -> str:
    return start + secrets.token_urlsafe(12)


POOLER = "aws-0-ap-south-1.pooler.supabase.com:5432"
GOOD = {
    "DATABASE_URL": f"postgresql://postgres.ourproject:{made_up()}@{POOLER}/postgres",
    "SUPABASE_URL": "https://ourproject.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": made_up("sb_publishable_"),
}


def problems(**changes) -> str:
    with pytest.raises(WrongSettings) as raised:
        read(GOOD | changes)
    return str(raised.value)


def test_good_settings_are_read():
    settings = read(GOOD)
    assert settings.database_url == GOOD["DATABASE_URL"]
    assert settings.supabase_url == GOOD["SUPABASE_URL"]
    assert settings.publishable_key == GOOD["SUPABASE_PUBLISHABLE_KEY"]


@pytest.mark.parametrize("name", NAMES)
@pytest.mark.parametrize("value", ["", "   "])
def test_a_missing_one_is_named(name, value):
    assert problems(**{name: value}) == (
        f"{name} is missing. Add it to .env, or to the service's settings in Render."
    )


def test_every_missing_one_is_named_at_once():
    with pytest.raises(WrongSettings) as raised:
        read({})
    assert [line.split()[0] for line in str(raised.value).splitlines()] == list(NAMES)


@pytest.mark.parametrize(
    ("name", "value"),
    [
        (
            "DATABASE_URL",
            "postgresql://postgres.x:[YOUR-PASSWORD]@x.pooler.supabase.com:5432/postgres",
        ),
        ("SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co"),
        ("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_your-key"),
    ],
)
def test_one_still_from_the_example_is_named(name, value):
    assert problems(**{name: value}) == (
        f"{name} still has part of the example in it. Use your own value from Supabase."
    )


@pytest.mark.parametrize(
    ("name", "value", "starts"),
    [
        ("DATABASE_URL", "mysql://user:pw@host/db", "DATABASE_URL should look like"),
        ("DATABASE_URL", "postgresql://user@host/db", "DATABASE_URL should look like"),
        ("DATABASE_URL", "postgresql://user:pw@:5432/db", "DATABASE_URL should look like"),
        ("DATABASE_URL", "postgresql://user:pw@host:port/db", "DATABASE_URL should look like"),
        ("DATABASE_URL", "postgresql://user:pw@host:99999/db", "DATABASE_URL should look like"),
        ("SUPABASE_URL", "http://ourproject.supabase.co", "SUPABASE_URL should look like"),
        ("SUPABASE_URL", "https://evil.example", "SUPABASE_URL should look like"),
        ("SUPABASE_PUBLISHABLE_KEY", made_up("eyJ"), "SUPABASE_PUBLISHABLE_KEY should"),
    ],
)
def test_one_of_the_wrong_kind_is_named(name, value, starts):
    assert problems(**{name: value}).startswith(starts)


def database_url(password: str) -> str:
    return f"postgresql://postgres.ourproject:{password}@{POOLER}/postgres"


def test_an_at_sign_in_the_password_has_to_be_written_as_percent_40():
    password = f"{made_up()}@{made_up()}"
    assert problems(DATABASE_URL=database_url(password)) == (
        "DATABASE_URL has more than one @. If the password has one, write it as %40."
    )
    written_right = database_url(quote(password, safe=""))
    assert read(GOOD | {"DATABASE_URL": written_right}).database_url == written_right


@pytest.mark.parametrize("awkward", ["@", "@x:1", ":", "/", "?", "#", "%", "%40", "[", "]", " "])
def test_an_address_that_passes_is_read_the_same_way_when_connecting(awkward):
    """The connection reads the host and port from the address itself. If the two disagreed, part
    of the password could end up in the host, and from there in an error message."""
    address = database_url(f"{made_up()}{awkward}{made_up()}")
    if check("DATABASE_URL", address) is None:
        url = postgres_url(address)
        assert (url.host, url.port) == ("aws-0-ap-south-1.pooler.supabase.com", 5432)


def test_a_secret_key_is_refused():
    assert "is a secret key, which must never reach the browser" in problems(
        SUPABASE_PUBLISHABLE_KEY=made_up("sb_secret_")
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"SUPABASE_PUBLISHABLE_KEY": "sb_secret_DoNotPrintMe"},
        {"DATABASE_URL": "mysql://user:DoNotPrintMe@host/db"},
        {"SUPABASE_URL": "https://DoNotPrintMe.example"},
        {"DATABASE_URL": "postgresql://postgres.x:YOUR-PASSWORD@DoNotPrintMe/postgres"},
        {"DATABASE_URL": "postgresql://postgres.x:pw@DoNotPrintMe@pooler.example.com/postgres"},
        {"DATABASE_URL": "postgresql://postgres.x:pw@DoNotPrintMe:1@pooler.example.com/postgres"},
    ],
)
def test_no_value_is_printed(changes, monkeypatch, capsys):
    for name, value in (GOOD | changes).items():
        monkeypatch.setenv(name, value)
    with pytest.raises(SystemExit) as stopped:
        shared.main(["check"])
    printed = str(stopped.value) + capsys.readouterr().out
    assert "can't start until these settings are fixed" in printed
    assert "DoNotPrintMe" not in printed


def test_the_check_says_when_theyre_right(monkeypatch, capsys):
    for name, value in GOOD.items():
        monkeypatch.setenv(name, value)
    shared.main(["check"])
    assert capsys.readouterr().out == "The Supabase settings look right.\n"


def test_anything_else_is_refused():
    with pytest.raises(SystemExit, match="Use `python -m backend.shared`"):
        shared.main(["seed"])
