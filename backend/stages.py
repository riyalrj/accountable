"""The six stages, in order, with each one's usual probability of close."""

USUAL_PROBABILITY = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}
STAGES = list(USUAL_PROBABILITY)
OPEN_STAGES = STAGES[:4]
CLOSED_STAGES = STAGES[4:]
FUNNEL_STAGES = STAGES[:5]
