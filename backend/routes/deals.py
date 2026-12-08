"""Deals API (spec 3.5)."""

from fastapi import APIRouter, Response

from backend.db import transaction
from backend.schemas import DealIn, MoveIn
from backend.services import deals as service
from backend.services import pipeline, timelines

router = APIRouter(prefix="/api")


@router.get("/deals")
def list_deals(
    q: str | None = None,
    stage: str | None = None,
    late: bool = False,
    sort: str = "close_date",
    dir: str | None = None,
    page: int = 1,
    size: int = 25,
):
    with transaction(write=False) as conn:
        # Close date defaults to newest first; other columns to A to Z.
        direction = dir or ("desc" if sort == "close_date" else "asc")
        return service.list_deals(conn, q, stage or None, late, sort, direction, page, size)


@router.post("/deals", status_code=201)
def create_deal(body: DealIn):
    with transaction() as conn:
        return service.create(conn, body)


@router.get("/deals/{deal_id}")
def get_deal(deal_id: int):
    with transaction(write=False) as conn:
        return service.get(conn, deal_id)


@router.patch("/deals/{deal_id}")
def update_deal(deal_id: int, body: DealIn):
    with transaction() as conn:
        return service.update_deal(conn, deal_id, body)


@router.post("/deals/{deal_id}/move")
def move_deal(deal_id: int, body: MoveIn):
    """Returns the whole board, so the client can replace its copy (plan decision)."""
    with transaction() as conn:
        service.move(conn, deal_id, body)
        return pipeline.board(conn)


@router.get("/deals/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: int):
    with transaction(write=False) as conn:
        return service.delete_impact(conn, deal_id)


@router.get("/deals/{deal_id}/timeline")
def deal_timeline(deal_id: int, offset: int = 0, limit: int = 50):
    with transaction(write=False) as conn:
        return timelines.deal_timeline(conn, deal_id, offset, limit)


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int):
    with transaction() as conn:
        service.delete_deal(conn, deal_id)
    return Response(status_code=204)
