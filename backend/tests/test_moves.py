"""A card's place in its column. `api.column` also checks there are no gaps or repeats."""

import pytest

from backend import deal_rules


@pytest.fixture
def board(api):
    """New has A, B, C and D from the top. Proposal has X and Y. The rest are empty."""
    deals = {}
    for stage, names in {"New": "DCBA", "Proposal": "YX"}.items():
        for name in names:
            deals[name] = api.add("deals", name=name, value=100, stage=stage)
    assert api.column("New") == list("ABCD")
    return deals


@pytest.mark.parametrize(
    ("position", "order"),
    [(0, "AXY"), (1, "XAY"), (2, "XYA"), (99, "XYA")],
    ids=["top", "middle", "bottom", "past the end"],
)
def test_a_card_lands_where_it_was_dropped(api, board, position, order):
    moved = api.move(board["A"], "Proposal", position)
    assert moved["deal"]["position"] == order.index("A")
    assert api.column("Proposal") == list(order)
    assert api.column("New") == list("BCD")


def test_a_card_can_go_into_an_empty_column(api, board):
    api.move(board["B"], "Qualified", 5)
    assert api.column("Qualified") == ["B"]


@pytest.mark.parametrize(
    ("card", "position", "order"),
    [("A", 2, "BCAD"), ("D", 0, "DABC"), ("B", 1, "ABCD"), ("A", 3, "BCDA")],
)
def test_moving_within_a_column_changes_only_the_order(api, board, card, position, order):
    before = {deal["id"]: deal for deal in api.read("deals")}
    moved = api.move(board[card], "New", position)
    assert moved["stage_change_id"] is None
    assert api.column("New") == list(order)
    for deal in api.read("deals"):
        assert deal | {"position": 0} == before[deal["id"]] | {"position": 0}
    assert api.read(f"deals/{board[card]['id']}/timeline") == []


def test_new_deals_and_stages_changed_in_the_form_go_to_the_top(api, board):
    api.add("deals", name="E", value=1, stage="Proposal")
    api.change(f"deals/{board['C']['id']}", stage="Proposal")
    assert api.column("Proposal") == list("CEXY")
    assert api.column("New") == list("ABD")


def test_deleting_a_deal_leaves_no_gap(api, board):
    api.delete(f"/api/deals/{board['B']['id']}")
    assert api.column("New") == list("ACD")


def test_only_a_move_to_another_column_can_have_an_entry(api, board):
    moved = api.move(board["A"], "Qualified")
    (entry,) = api.read(f"deals/{board['A']['id']}/timeline")
    assert moved["stage_change_id"] == entry["id"]


@pytest.mark.parametrize("values", [{}, {"stage": "Won"}, {"stage": "Won", "position": -1}])
def test_a_move_needs_a_stage_and_a_place(api, board, values):
    address = f"/api/deals/{board['A']['id']}/move"
    assert api.post(address, json=values).status_code == 422
    assert api.column("New") == list("ABCD")


@pytest.mark.parametrize("failing", ["renumber", "make_customer"])
def test_if_any_part_of_a_save_fails_nothing_changes(api, board, monkeypatch, failing):
    contact = api.add("contacts", name="Priya Shah")
    api.change(f"deals/{board['A']['id']}", contact_id=contact["id"])
    before = api.read("deals"), api.read("contacts"), api.read("dashboard")

    def fail(*_):
        raise RuntimeError("Something broke")

    monkeypatch.setattr(deal_rules, failing, fail)
    address = f"/api/deals/{board['A']['id']}"
    for response in (
        api.post(f"{address}/move", json={"stage": "Won", "position": 0}),
        api.patch(address, json={"stage": "Won", "name": "Changed"}),
    ):
        assert response.status_code == 500
        assert "nothing was changed" in response.json()["message"]
    assert (api.read("deals"), api.read("contacts"), api.read("dashboard")) == before
