"""Search, sort and paging, shared by the three lists."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Annotated, Any, Literal

from fastapi import Depends, Query
from sqlalchemy import ColumnElement, Connection, Row, Select, case, func, or_, select

from accountable.errors import FieldError

MAX_PAGE_SIZE = 100
DEFAULT_PAGE_SIZE = 25


@dataclass(frozen=True)
class PageParams:
    q: str | None
    sort: str | None
    order: Literal["asc", "desc"]
    page: int
    page_size: int


def page_params(
    q: str | None = None,
    sort: str | None = None,
    order: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1)] = DEFAULT_PAGE_SIZE,
) -> PageParams:
    return PageParams(
        q=(q or "").strip() or None,
        sort=sort,
        order=order,
        page=page,
        page_size=min(page_size, MAX_PAGE_SIZE),
    )


Paging = Annotated[PageParams, Depends(page_params)]


def ordered(column: ColumnElement, keys: tuple[str, ...]) -> ColumnElement:
    """Sorts stage or status in their own order rather than alphabetically."""
    return case({key: index for index, key in enumerate(keys)}, value=column)


def search(columns: list[ColumnElement], text: str) -> ColumnElement:
    """Case-insensitive contains on any of the columns. % and _ are matched as plain characters."""
    return or_(*(column.contains(text, autoescape=True) for column in columns))


def run_list(
    connection: Connection,
    query: Select,
    params: PageParams,
    *,
    search_columns: list[ColumnElement],
    sorts: Mapping[str, ColumnElement],
    default_sort: str,
    tie_breaker: ColumnElement,
    to_item: Callable[[Row], dict[str, Any]],
) -> dict[str, Any]:
    if params.q:
        query = query.where(search(search_columns, params.q))

    key = params.sort or default_sort
    if key not in sorts:
        raise FieldError({"sort": "You can't sort by that column"})
    sort_column = sorts[key]
    direction = sort_column.desc() if params.order == "desc" else sort_column.asc()

    total = connection.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
    rows = connection.execute(
        query.order_by(direction.nulls_last(), tie_breaker)
        .limit(params.page_size)
        .offset((params.page - 1) * params.page_size)
    ).all()
    return {
        "items": [to_item(row) for row in rows],
        "total": total or 0,
        "page": params.page,
        "page_size": params.page_size,
    }
