"""Timelines: what's on them, and in what order."""


def log(api, description, day=18, **link):
    values = {
        "type": "note",
        "description": description,
        "happened_at": f"2026-12-{day:02}T06:00:00Z",
    }
    return api.add("activities", **values, **link)


def entries(api, address):
    return [
        entry.get("description") or f"{entry['from_stage']} to {entry['to_stage']}"
        for entry in api.read(f"{address}/timeline")
    ]


def test_a_deals_timeline_is_newest_first(api, set_clock):
    deal = api.add("deals", name="Scanners", value=1)
    link = {"deal_id": deal["id"]}
    log(api, "Second", day=10, **link)
    log(api, "Fourth", day=18, **link)
    log(api, "First", day=1, **link)
    set_clock(2026, 12, 12, 9)
    api.move(deal, "Proposal")
    assert entries(api, f"deals/{deal['id']}") == ["Fourth", "New to Proposal", "Second", "First"]


def test_entries_from_the_same_time_have_the_last_one_logged_first(api):
    deal = api.add("deals", name="Scanners", value=1)
    for name in "ABC":
        log(api, name, deal_id=deal["id"])
    assert entries(api, f"deals/{deal['id']}") == ["C", "B", "A"]


def test_a_contacts_timeline_includes_their_deals_with_the_deals_name(api):
    priya = api.add("contacts", name="Priya Shah")
    theirs = api.add("deals", name="Scanners", value=1, contact_id=priya["id"])
    other = api.add("deals", name="Someone else's", value=1)
    log(api, "On the contact", day=2, contact_id=priya["id"])
    log(api, "On the deal", day=3, deal_id=theirs["id"])
    log(api, "On another deal", day=4, deal_id=other["id"])
    api.move(theirs, "Won")

    assert entries(api, f"contacts/{priya['id']}") == [
        "New to Won",
        "On the deal",
        "On the contact",
    ]
    moved, on_deal, on_contact = api.read(f"contacts/{priya['id']}/timeline")
    assert moved["deal_name"] == on_deal["deal_name"] == "Scanners"
    assert moved["deal_id"] == on_deal["deal_id"] == theirs["id"]
    assert (on_contact["deal_id"], on_contact["contact_name"]) == (None, "Priya Shah")
    assert entries(api, f"deals/{theirs['id']}") == ["New to Won", "On the deal"]


def test_a_contacts_timeline_follows_the_deal_when_its_main_contact_changes(api):
    priya = api.add("contacts", name="Priya Shah")
    leo = api.add("contacts", name="Leo Fontaine")
    deal = api.add("deals", name="Scanners", value=1, contact_id=priya["id"])
    log(api, "On the deal", day=3, deal_id=deal["id"])
    api.move(deal, "Qualified")

    api.change(f"deals/{deal['id']}", contact_id=leo["id"])
    assert entries(api, f"contacts/{priya['id']}") == []
    assert entries(api, f"contacts/{leo['id']}") == ["New to Qualified", "On the deal"]


def test_each_entry_says_who_added_it_or_made_the_move(api):
    """A5: Jordan Lee moves a deal that Alex Rivera added and logged a note on."""
    deal = api.add("deals", name="Scanners", value=1)
    log(api, "Asked for a quote", deal_id=deal["id"])
    api.sign_in_as("made-up-jordan")
    api.move(deal, "Qualified")
    moved, logged = api.read(f"deals/{deal['id']}/timeline")
    assert (moved["kind"], moved["by"]) == ("stage_change", "Jordan Lee")
    assert (logged["kind"], logged["by"]) == ("activity", "Alex Rivera")
    assert [entry["by"] for entry in api.read("dashboard")["recent"]] == [
        "Jordan Lee",
        "Alex Rivera",
    ]
