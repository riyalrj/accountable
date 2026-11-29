def test_meta_lists_the_stages_in_order(client):
    body = client.get("/api/meta").json()
    assert body["today"] == "2026-11-29"
    assert [s["key"] for s in body["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert body["stages"][4] == {"key": "won", "name": "Won", "probability": 100, "open": False}


def test_meta_gives_the_new_deal_defaults(client):
    assert client.get("/api/meta").json()["new_deal"] == {
        "stage": "new",
        "probability": 10,
        "close_date": "2026-12-29",
    }
