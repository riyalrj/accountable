"""Activities API (spec 3.5), including marking done."""

from fastapi import APIRouter, Response

from backend.db import transaction
from backend.schemas import ActivityIn
from backend.services import activities as service

router = APIRouter(prefix="/api")


@router.post("/activities", status_code=201)
def create_activity(body: ActivityIn):
    with transaction() as conn:
        return service.create(conn, body)


@router.get("/activities/{activity_id}")
def get_activity(activity_id: int):
    with transaction(write=False) as conn:
        return service.get(conn, activity_id)


@router.patch("/activities/{activity_id}")
def update_activity(activity_id: int, body: ActivityIn):
    with transaction() as conn:
        return service.update_activity(conn, activity_id, body)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int):
    with transaction() as conn:
        service.delete_activity(conn, activity_id)
    return Response(status_code=204)
