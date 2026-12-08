"""The six deal stages (R-DEAL-2) and the contact statuses."""

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]

NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

# The steps of the funnel (decision 4): New to Won, in order.
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]

STATUSES = ["lead", "qualified", "customer"]
STATUS_NAMES = {"lead": "Lead", "qualified": "Qualified", "customer": "Customer"}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def expected(value_times_probability: int) -> int:
    """Expected revenue from a sum of value * probability, rounded to the dollar.

    Rounds halves up, the same way the frontend's Math.round does for
    positive numbers, so both sides agree.
    """
    return (value_times_probability + 50) // 100
