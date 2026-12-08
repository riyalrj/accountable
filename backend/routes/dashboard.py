"""Dashboard API (spec 3.5, 3.6)."""

from fastapi import APIRouter

from backend.db import transaction
from backend.services import dashboard as service

router = APIRouter(prefix="/api")


@router.get("/dashboard")
def get_dashboard():
    with transaction(write=False) as conn:
        return service.dashboard(conn)
