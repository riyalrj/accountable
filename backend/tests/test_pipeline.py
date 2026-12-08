"""The board: R-PIPE-1, R-PIPE-3, R-PIPE-6."""

from datetime import date

from backend import db
from backend.tests.conftest import set_row


def by_stage(board: dict) -> dict[str, dict]:
    return {col["stage"]: col for col in board["columns"]}


def test_six_columns_in_stage_order_with_cards_by_position(make, client):
    make.deal(name="Lower", stage="proposal")
    make.deal(name="Upper", stage="proposal")
    board = client.get("/api/pipeline").json()
    assert [c["stage"] for c in board["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    assert [c["name"] for c in by_stage(board)["proposal"]["cards"]] == ["Upper", "Lower"]


def test_won_and_lost_show_only_the_last_90_days(make, client):
    day_90 = make.deal(name="Day 90", stage="won")
    day_91 = make.deal(name="Day 91", stage="won")
    old_lost = make.deal(name="Old lost", stage="lost")
    set_row(db.deals, day_90["id"], close_date=date(2026, 9, 9))  # 90 days before Dec 8
    set_row(db.deals, day_91["id"], close_date=date(2026, 9, 8))
    set_row(db.deals, old_lost["id"], close_date=date(2025, 1, 1))
    open_old = make.deal(name="Open and old", stage="new", close_date="2025-01-01")
    columns = by_stage(client.get("/api/pipeline").json())
    assert [c["name"] for c in columns["won"]["cards"]] == ["Day 90"]
    assert columns["won"]["hidden"] == 1
    assert columns["lost"]["cards"] == [] and columns["lost"]["hidden"] == 1
    assert [c["id"] for c in columns["new"]["cards"]] == [open_old["id"]]
    assert columns["new"]["hidden"] == 0


def test_column_and_board_totals(make, client):
    make.deal(stage="new", value=10_001, probability=10)
    make.deal(stage="new", value=20_000, probability=15)
    make.deal(stage="negotiation", value=5, probability=50)  # 2.5 -> 3
    make.deal(stage="won", value=7_000)
    make.deal(stage="lost", value=3_000)
    board = client.get("/api/pipeline").json()
    columns = by_stage(board)
    assert columns["new"]["count"] == 2
    assert columns["new"]["value"] == 30_001
    assert columns["new"]["expected"] == 4_000  # 1000.1 + 3000 = 4000.1, rounded
    assert columns["negotiation"]["expected"] == 3
    assert columns["won"]["value"] == 7_000 and columns["won"]["expected"] == 7_000
    assert columns["lost"]["expected"] == 0
    # Open totals leave out Won and Lost, rounding the sum once.
    assert board["totals"] == {"count": 3, "value": 30_006, "expected": 4_003}


def test_cards_carry_their_details_and_late_flag(make, client):
    org = make.org(name="Northwind Logistics")
    person = make.contact(name="Priya Shah")
    make.deal(
        name="Northwind renewal",
        organization_id=org["id"],
        contact_id=person["id"],
        stage="negotiation",
        value=45_000,
        close_date="2026-12-01",
    )
    card = by_stage(client.get("/api/pipeline").json())["negotiation"]["cards"][0]
    assert card["organization_name"] == "Northwind Logistics"
    assert card["contact_name"] == "Priya Shah"
    assert card["value"] == 45_000 and card["probability"] == 75
    assert card["close_date"] == "2026-12-01"
    assert card["is_late"] is True
