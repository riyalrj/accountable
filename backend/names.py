"""Comparing and ordering names here, because SQLite and Postgres would each do it their own way.

SQLite only knows the capitals from A to Z, and Postgres orders names by the server's language.
"""

import unicodedata
from collections.abc import Iterable


def key(name: str) -> str:
    """The same text for "CAFÉ" and "café", for matching and ordering."""
    folded = unicodedata.normalize("NFC", name).casefold()
    return unicodedata.normalize("NFC", folded)


def in_order(records: Iterable[dict]) -> list[dict]:
    """By name, then by id, so two with the same name always come in the same order."""
    return sorted(records, key=lambda record: (key(record["name"]), record["id"]))
