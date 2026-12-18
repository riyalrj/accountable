"""What GET /dashboard returns. The mockup worked out the same figures separately."""


def test_the_sample_data_gives_the_mockups_figures(sample_api):
    dashboard = sample_api.read("dashboard")
    assert dashboard["open_pipeline"] == {"value": 759_300, "count": 24}
    assert dashboard["expected_revenue"] == 346_180
    assert dashboard["months"][-1] == {"month": "2026-12", "revenue": 71_250, "deals": 3}
    assert dashboard["months"][-2] == {"month": "2026-11", "revenue": 96_400, "deals": 4}
    assert [month["deals"] for month in dashboard["months"]] == [2, 1, 3, 2, 3, 3, 1, 2, 4, 3, 4, 3]
    assert [(stage["value"], stage["expected"]) for stage in dashboard["stages"]] == [
        (116_300, 14_730),
        (207_000, 53_450),
        (225_500, 115_450),
        (210_500, 162_550),
    ]
    assert [step["value"] for step in dashboard["funnel"]] == [
        1_700_150,
        1_571_850,
        1_309_850,
        1_015_850,
        737_850,
    ]


def test_the_funnels_won_figure_is_the_12_months_added_up(sample_api):
    dashboard = sample_api.read("dashboard")
    assert dashboard["funnel"][-1]["value"] == sum(m["revenue"] for m in dashboard["months"])


def test_follow_ups_are_soonest_first_without_the_done_ones(sample_api):
    follow_ups = sample_api.read("dashboard")["follow_ups"]
    assert len(follow_ups) == 11
    dates = [follow_up["follow_up_date"] for follow_up in follow_ups]
    assert dates == sorted(dates)
    assert (follow_ups[0]["description"], dates[0]) == ("Send the revised quote", "2026-12-14")

    sample_api.change(f"activities/{follow_ups[0]['id']}", done=True)
    assert sample_api.read("dashboard")["follow_ups"] == follow_ups[1:]


def test_there_are_ten_recent_entries_newest_first(sample_api):
    recent = sample_api.read("dashboard")["recent"]
    assert len(recent) == 10
    assert [entry["at"] for entry in recent] == sorted((e["at"] for e in recent), reverse=True)
    assert (recent[0]["to_stage"], recent[0]["deal_name"]) == ("Won", "Support renewal")
    assert all(entry["deal_id"] or entry["contact_id"] for entry in recent)


def test_a_win_shows(sample_api):
    before = sample_api.read("dashboard")
    fleet = next(deal for deal in sample_api.read("deals") if deal["name"] == "Fleet tracking")
    sample_api.move(fleet, "Won")
    after = sample_api.read("dashboard")
    assert after["open_pipeline"] == {"value": 759_300 - 74_000, "count": 23}
    assert after["expected_revenue"] == 346_180 - 55_500
    assert after["months"][-1] == {"month": "2026-12", "revenue": 71_250 + 74_000, "deals": 4}
    assert after["funnel"][-1]["value"] == before["funnel"][-1]["value"] + 74_000
    assert after["recent"][0]["deal_name"] == "Fleet tracking"


def test_a_new_follow_up_shows(sample_api):
    contact = sample_api.read("contacts")[0]
    values = {"type": "call", "description": "Ring back", "follow_up_date": "2026-12-01"}
    sample_api.add("activities", **values, contact_id=contact["id"])
    first = sample_api.read("dashboard")["follow_ups"][0]
    assert (first["description"], first["contact_name"]) == ("Ring back", contact["name"])


def test_with_no_records_the_figures_are_zero(api):
    dashboard = api.read("dashboard")
    assert dashboard["open_pipeline"] == {"value": 0, "count": 0}
    assert dashboard["expected_revenue"] == 0
    assert len(dashboard["months"]) == 12
    assert all(month["revenue"] == month["deals"] == 0 for month in dashboard["months"])
    assert all(stage["value"] == stage["expected"] == 0 for stage in dashboard["stages"])
    assert [step["value"] for step in dashboard["funnel"]] == [0] * 5
    assert dashboard["follow_ups"] == dashboard["recent"] == []
