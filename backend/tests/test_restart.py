"""The app closed and opened again. The end-to-end tests start the real server."""

from backend.tests.conftest import start


def test_changes_are_still_there_after_a_restart(db_path):
    with start(db_path) as api:
        sample_deals = len(api.read("deals"))
        added = api.add("deals", name="New tills", value=5000)
        api.move(added, "Proposal", 2)

    with start(db_path) as api:
        assert len(api.read("deals")) == sample_deals + 1
        kept = api.read(f"deals/{added['id']}")
        assert (kept["name"], kept["value"]) == ("New tills", 5000)
        assert (kept["stage"], kept["position"], kept["probability"]) == ("Proposal", 2, 50)
        assert kept["updated_by_name"] == "Alex Rivera"
