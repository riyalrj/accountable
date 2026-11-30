import pytest


def column(client, stage: str) -> list[str]:
    ids = [d["id"] for d in client.get("/api/deals", params={"stage": stage, "page_size": 100}).json()["items"]]
    full = [client.get(f"/api/deals/{i}").json() for i in ids]
    return [d["name"] for d in sorted(full, key=lambda d: (d["position"], d["id"]))]


def entries(client, deal_id: int) -> int:
    return len(client.get(f"/api/deals/{deal_id}/timeline").json()["items"])


@pytest.fixture
def board(client, api):
    """Qualified: Q1, Q2, Q3 from the top. Proposal: P1, P2, P3. Negotiation is empty."""
    org = api.org()
    deals = {}
    for stage, prefix in (("qualified", "Q"), ("proposal", "P")):
        for number in (3, 2, 1):  # each new deal goes to the top
            deal = api.deal(org["id"], f"{prefix}{number}", stage=stage)
            deals[deal["name"]] = deal
    assert column(client, "qualified") == ["Q1", "Q2", "Q3"]
    assert column(client, "proposal") == ["P1", "P2", "P3"]
    return deals


def move(client, deal, stage, before=None):
    return client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": stage, "before_id": before["id"] if before else None}
    )


def test_a_move_to_another_stage_lands_just_above_before_id(client, board):
    moved = move(client, board["Q2"], "proposal", board["P2"])
    assert moved.status_code == 200
    assert moved.json()["stage"] == "proposal"
    assert moved.json()["probability"] == 50
    assert column(client, "proposal") == ["P1", "Q2", "P2", "P3"]
    assert column(client, "qualified") == ["Q1", "Q3"]


def test_with_before_id_null_it_lands_at_the_bottom(client, board):
    move(client, board["Q1"], "proposal")
    assert column(client, "proposal") == ["P1", "P2", "P3", "Q1"]


def test_a_move_to_the_top_and_into_an_empty_column(client, board):
    move(client, board["Q3"], "proposal", board["P1"])
    assert column(client, "proposal") == ["Q3", "P1", "P2", "P3"]
    move(client, board["P3"], "negotiation")
    assert column(client, "negotiation") == ["P3"]


def test_moves_within_a_column_keep_the_exact_order(client, board):
    move(client, board["P3"], "proposal", board["P1"])  # up
    assert column(client, "proposal") == ["P3", "P1", "P2"]
    move(client, board["P3"], "proposal", board["P2"])  # down one
    assert column(client, "proposal") == ["P1", "P3", "P2"]
    move(client, board["P1"], "proposal")  # down to the bottom
    assert column(client, "proposal") == ["P3", "P2", "P1"]
    # A move within a column adds no entry.
    assert entries(client, board["P1"]["id"]) == 1


def test_a_move_to_won_applies_the_won_rules(client, api, board):
    org_id = board["Q1"]["organization"]["id"]
    lead = api.contact(organization_id=org_id)
    client.patch(f"/api/deals/{board['Q1']['id']}", json={"contact_id": lead["id"]})
    won = move(client, board["Q1"], "won").json()
    assert won["probability"] == 100
    assert won["close_date"] == "2026-11-29"
    assert client.get(f"/api/contacts/{lead['id']}").json()["status"] == "customer"
    timeline = client.get(f"/api/deals/{board['Q1']['id']}/timeline").json()["items"]
    assert (timeline[0]["from_stage"], timeline[0]["to_stage"]) == ("qualified", "won")


def test_a_move_to_the_same_place_changes_nothing(client, board):
    before = client.get(f"/api/deals/{board['P2']['id']}").json()
    for target in (board["P3"], None):
        if target is None:
            # P3 is at the bottom already.
            response = move(client, board["P3"], "proposal")
        else:
            response = move(client, board["P2"], "proposal", target)
        assert response.status_code == 200
    assert column(client, "proposal") == ["P1", "P2", "P3"]
    after = client.get(f"/api/deals/{board['P2']['id']}").json()
    assert after["updated_at"] == before["updated_at"]
    assert entries(client, board["P2"]["id"]) == 1
    assert entries(client, board["P3"]["id"]) == 1


def test_a_before_id_from_another_stage_gets_a_422(client, board):
    response = move(client, board["Q1"], "proposal", board["Q2"])
    assert response.status_code == 422
    assert response.json() == {"errors": {"before_id": "Choose a deal in that stage"}}
    missing = client.post(f"/api/deals/{board['Q1']['id']}/move", json={"stage": "proposal", "before_id": 999})
    assert missing.status_code == 422
    assert column(client, "qualified") == ["Q1", "Q2", "Q3"]


def test_a_missing_deal_gets_a_404(client, board):
    response = client.post("/api/deals/999/move", json={"stage": "proposal", "before_id": None})
    assert response.status_code == 404


def test_a_bad_stage_gets_a_422(client, board):
    response = client.post(f"/api/deals/{board['Q1']['id']}/move", json={"stage": "sideways", "before_id": None})
    assert response.json() == {"errors": {"stage": "Choose a stage"}}
