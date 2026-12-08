"""Search, sort and paging shared by the three tables (R-TAB-1 to R-TAB-3).

Portable to Postgres: `icontains` for search (with % and _ escaped), `lower()`
for sorting text, and NULLs placed last explicitly in both directions.
"""

from collections.abc import Mapping, Sequence
from datetime import date, datetime
from typing import Any

from sqlalchemy import ColumnElement, Select, case, func, or_, select

from backend.errors import Invalid
from backend.stages import STAGES, STATUSES

SIZES = (25, 50, 100)


def check_paging(page: int, size: int) -> None:
    errors = {}
    if page < 1:
        errors["page"] = "Pages start at 1."
    if size not in SIZES:
        errors["size"] = "Show 25, 50 or 100 rows."
    if errors:
        raise Invalid(errors)


def check_dir(direction: str) -> None:
    if direction not in ("asc", "desc"):
        raise Invalid({"dir": "Sort A to Z (asc) or Z to A (desc)."})


def search(stmt: Select, columns: Sequence[ColumnElement], q: str | None) -> Select:
    term = (q or "").strip()
    if not term:
        return stmt
    return stmt.where(or_(*[col.icontains(term, autoescape=True) for col in columns]))


def sort_key(column: ColumnElement, kind: str = "text") -> ColumnElement:
    if kind == "text":
        return func.lower(column)
    if kind == "stage":
        return case({stage: i for i, stage in enumerate(STAGES)}, value=column)
    if kind == "status":
        return case({status: i for i, status in enumerate(STATUSES)}, value=column)
    return column


def order(
    stmt: Select,
    sortable: Mapping[str, tuple[ColumnElement, str]],
    sort: str,
    direction: str,
    id_column: ColumnElement,
) -> Select:
    if sort not in sortable:
        raise Invalid({"sort": "That column can't be sorted."})
    check_dir(direction)
    column, kind = sortable[sort]
    key = sort_key(column, kind)
    key = key.desc() if direction == "desc" else key.asc()
    # Ids break ties, so pages never overlap or skip a row.
    return stmt.order_by(key.nulls_last(), id_column.asc())


def page(conn, stmt: Select, page_number: int, size: int) -> list[Mapping[str, Any]]:
    rows = conn.execute(stmt.limit(size).offset((page_number - 1) * size))
    return list(rows.mappings())


def count(conn, stmt: Select) -> int:
    return conn.execute(select(func.count()).select_from(stmt.order_by(None).subquery())).scalar_one()


def iso_date(value: date | None) -> str | None:
    return value.isoformat() if value is not None else None


def iso_utc(value: datetime | None) -> str | None:
    """A naive UTC time as ISO 8601 with Z, so browsers read it as UTC."""
    if value is None:
        return None
    return value.replace(microsecond=0).isoformat() + "Z"
