"""Pipeline moves: R-PIPE-2, R-DEAL-3 to R-DEAL-6."""

from datetime import date

from sqlalchemy import select

from backend import db
from backend.tests.conftest import set_row


def column(board: dict, stage: str) -> list[str]:
    return [c["name"] for c in next(col for col in board["columns"] if col["stage"] == stage)["cards"]]


def move(client, deal_id: int, stage: str, before_id: int | None):
    return client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "before_id": before_id})


def stage_change_count() -> int:
    with db.transaction(write=False) as conn:
        return len(conn.execute(select(db.stage_changes.c.id)).all())


def make_column(make, stage: str, names: list[str]) -> dict[str, dict]:
    """Deals in a column, top to bottom in the order given."""
    made = {}
    for name in reversed(names):  # each new deal goes to the top
        made[name] = make.deal(name=name, stage=stage)
    return made


def position(deal_id: int) -> float:
    with db.transaction(write=False) as conn:
        return conn.execute(select(db.deals.c.position).where(db.deals.c.id == deal_id)).scalar_one()


def test_drop_between_two_cards_lands_halfway(make, client):
    deals = make_column(make, "proposal", ["A", "B", "C"])
    a, b = position(deals["A"]["id"]), position(deals["B"]["id"])
    response = move(client, deals["C"]["id"], "proposal", deals["B"]["id"])
    assert response.status_code == 200
    assert column(response.json(), "proposal") == ["A", "C", "B"]
    assert position(deals["C"]["id"]) == (a + b) / 2
    assert stage_change_count() == 0


def test_drop_at_the_top_and_at_the_bottom(make, client):
    deals = make_column(make, "new", ["A", "B", "C"])
    top = move(client, deals["C"]["id"], "new", deals["A"]["id"]).json()
    assert column(top, "new") == ["C", "A", "B"]
    bottom = move(client, deals["A"]["id"], "new", None).json()
    assert column(bottom, "new") == ["C", "B", "A"]


def test_the_order_is_kept_after_a_refresh(make, client):
    deals = make_column(make, "qualified", ["A", "B", "C", "D"])
    move(client, deals["D"]["id"], "qualified", deals["B"]["id"])
    assert column(client.get("/api/pipeline").json(), "qualified") == ["A", "D", "B", "C"]


def test_a_move_to_another_column_applies_the_stage_rules(make, client):
    person = make.contact(status="qualified")
    mover = make.deal(name="Mover", stage="negotiation", probability=90, close_date="2027-01-31",
                      contact_id=person["id"])
    target = make_column(make, "won", ["W1", "W2"])
    board = move(client, mover["id"], "won", target["W2"]["id"]).json()
    assert column(board, "won") == ["W1", "Mover", "W2"]
    deal = client.get(f"/api/deals/{mover['id']}").json()
    assert deal["stage"] == "won"
    assert deal["probability"] == 100
    assert deal["close_date"] == "2026-12-08"
    assert client.get(f"/api/contacts/{person['id']}").json()["status"] == "customer"
    timeline = client.get(f"/api/deals/{mover['id']}/timeline").json()["items"]
    assert timeline[0]["from"] == "negotiation" and timeline[0]["to"] == "won"


def test_a_move_to_an_open_stage_uses_its_probability_and_keeps_the_date(make, client):
    mover = make.deal(stage="new", probability=5, close_date="2027-01-31")
    move(client, mover["id"], "proposal", None)
    deal = client.get(f"/api/deals/{mover['id']}").json()
    assert deal["probability"] == 50
    assert deal["close_date"] == "2027-01-31"


def test_a_move_into_an_empty_column(make, client):
    mover = make.deal(name="Alone", stage="new")
    board = move(client, mover["id"], "lost", None).json()
    assert column(board, "lost") == ["Alone"]
    assert column(board, "new") == []


def test_rejected_moves(make, client):
    deals = make_column(make, "new", ["A", "B"])
    other = make.deal(stage="proposal")
    wrong_column = move(client, deals["A"]["id"], "new", other["id"])
    assert wrong_column.status_code == 422
    assert "before_id" in wrong_column.json()["errors"]
    itself = move(client, deals["A"]["id"], "new", deals["A"]["id"])
    assert itself.status_code == 422
    assert move(client, 9999, "new", None).status_code == 404
    bad_stage = client.post(f"/api/deals/{deals['A']['id']}/move", json={"stage": "done"})
    assert bad_stage.status_code == 422
    missing_before = move(client, deals["A"]["id"], "new", 9999)
    assert missing_before.status_code == 422


def test_sixty_moves_into_one_gap_renumber_and_keep_the_order(make, client):
    deals = make_column(make, "proposal", ["Top", "Bottom"])
    movers = [make.deal(name=f"M{i:02d}", stage="new") for i in range(60)]
    for mover in movers:
        # Each card goes just above Bottom, so the gap halves every time.
        response = move(client, mover["id"], "proposal", deals["Bottom"]["id"])
        assert response.status_code == 200
    order = column(client.get("/api/pipeline").json(), "proposal")
    assert order == ["Top"] + [f"M{i:02d}" for i in range(60)] + ["Bottom"]
    positions = [position(deals["Top"]["id"])] + [position(m["id"]) for m in movers]
    assert positions == sorted(positions)
    assert len(set(positions)) == len(positions)


def test_hidden_won_cards_keep_their_positions(make, client):
    old = make.deal(name="Old win", stage="won")
    set_row(db.deals, old["id"], close_date=date(2026, 6, 1))
    recent = make_column(make, "won", ["R1", "R2"])
    old_position = position(old["id"])
    mover = make.deal(name="Mover", stage="negotiation")
    board = move(client, mover["id"], "won", recent["R2"]["id"]).json()
    assert column(board, "won") == ["R1", "Mover", "R2"]
    assert position(old["id"]) == old_position
