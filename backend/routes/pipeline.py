"""Pipeline API (spec 3.5)."""

from fastapi import APIRouter

from backend.db import transaction
from backend.services import pipeline as service

router = APIRouter(prefix="/api")


@router.get("/pipeline")
def get_pipeline():
    with transaction(write=False) as conn:
        return service.board(conn)
