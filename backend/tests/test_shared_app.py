"""The shared app: the built pages, its host name, /app-settings, and keeping the local app away."""

import ast

import pytest
from fastapi.testclient import TestClient

from backend import shared
from backend.settings import REPO_ROOT
from backend.shared_settings import SharedSettings

ON_RENDER = "accountable.onrender.com"


@pytest.fixture
def built(tmp_path):
    """A made-up build, like the one `npm run build` makes."""
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<!doctype html><title>Accountable</title>")
    (folder / "assets" / "index-B7qwcHBt.js").write_text("console.log('app')")
    (folder / "favicon.svg").write_text("<svg></svg>")
    (tmp_path / "secret.txt").write_text("outside the build")
    return folder


@pytest.fixture
def settings(db_path):
    return SharedSettings(str(db_path), "https://ourproject.supabase.co", "sb_publishable_x")


@pytest.fixture
def app(settings, built):
    with TestClient(
        shared.shared_app(settings, built=built),
        base_url="http://localhost:8000",
        raise_server_exceptions=False,
    ) as client:
        yield client


@pytest.mark.parametrize("address", ["/", "/deals", "/deals/5", "/organizations/12/", "/a/b/c"])
def test_any_address_gives_the_page(app, address):
    response = app.get(address)
    assert response.status_code == 200
    assert "<title>Accountable</title>" in response.text
    assert response.headers["cache-control"] == "no-cache"


def test_files_with_a_fingerprint_are_kept_for_good(app):
    response = app.get("/assets/index-B7qwcHBt.js")
    assert response.text == "console.log('app')"
    assert response.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert app.get("/favicon.svg").headers["cache-control"] == "no-cache"


@pytest.mark.parametrize(
    "address",
    ["/assets/index-OldVersion.js", "/missing.css", "/../secret.txt", "/%2e%2e/secret.txt"],
)
def test_a_file_that_isnt_there_is_a_404(app, address):
    response = app.get(address)
    assert response.status_code == 404
    assert "outside the build" not in response.text


def test_the_api_still_needs_a_sign_in_and_teammates_are_refused(app):
    assert app.get("/api/deals").status_code == 401
    assert (
        app.get("/api/deals", headers={"Authorization": "Bearer made-up-alex"}).status_code == 401
    )
    assert app.get("/api/nothing-here").status_code == 401


def test_app_settings_holds_supabases_address_and_key_and_the_time_zone(app):
    assert app.get("/app-settings").json() == {
        "time_zone": "America/New_York",
        "supabase": {"url": "https://ourproject.supabase.co", "key": "sb_publishable_x"},
    }


def test_it_answers_only_to_its_own_host_name(settings, built):
    with TestClient(
        shared.shared_app(settings, host_names={ON_RENDER}, built=built),
        base_url=f"https://{ON_RENDER}",
    ) as client:
        own = {"Origin": f"https://{ON_RENDER}"}
        assert client.get("/app-settings", headers=own).status_code == 200
        assert client.get("/", headers={"Host": "evil.example"}).status_code == 403
        assert client.get("/app-settings", headers={"Host": "localhost:8000"}).status_code == 403
        other = {"Origin": "https://evil.example"}
        assert client.get("/app-settings", headers=other).status_code == 403


def test_where_it_listens():
    assert shared.where_to_listen({}) == ("127.0.0.1", 8000, {"localhost", "127.0.0.1"})
    on_render = {"RENDER_EXTERNAL_HOSTNAME": ON_RENDER, "PORT": "10000"}
    assert shared.where_to_listen(on_render) == ("0.0.0.0", 10000, {ON_RENDER})


def test_it_wont_start_without_the_built_frontend(monkeypatch, tmp_path):
    from backend.tests.test_shared_settings import GOOD

    for name, value in GOOD.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(shared, "BUILT_FRONTEND", tmp_path / "not-built")
    with pytest.raises(SystemExit, match="hasn't been built"):
        shared.main([])


def imports_of(path) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.ImportFrom) and node.module:
            found |= {node.module} | {f"{node.module}.{alias.name}" for alias in node.names}
        elif isinstance(node, ast.Import):
            found |= {alias.name for alias in node.names}
    return found


def test_only_the_shared_app_reads_the_supabase_settings():
    """R1: so the local app, the commands and the tests can't reach Supabase."""
    backend = REPO_ROOT / "backend"
    readers = {
        str(path.relative_to(backend))
        for path in backend.rglob("*.py")
        if "tests" not in path.parts
        and any("shared_settings" in name or name.endswith(".shared") for name in imports_of(path))
    }
    assert readers == {"shared.py"}
    for name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"):
        mentions = {
            str(path.relative_to(backend))
            for path in backend.rglob("*.py")
            if "tests" not in path.parts and name in path.read_text(encoding="utf-8")
        }
        assert mentions == {"shared_settings.py"}, name


def test_starting_the_local_app_doesnt_load_the_supabase_settings():
    local = imports_of(REPO_ROOT / "backend" / "__main__.py")
    assert not any("shared" in name for name in local)
