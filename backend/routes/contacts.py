"""Contacts API (spec 3.5). Fixed paths come before /{contact_id}."""

from fastapi import APIRouter, Response

from backend.db import transaction
from backend.schemas import ContactIn
from backend.services import contacts as service
from backend.services import timelines

router = APIRouter(prefix="/api")


@router.get("/contacts")
def list_contacts(
    q: str | None = None,
    status: str | None = None,
    sort: str = "name",
    dir: str = "asc",
    page: int = 1,
    size: int = 25,
):
    with transaction(write=False) as conn:
        return service.list_contacts(conn, q, status or None, sort, dir, page, size)


@router.get("/contacts/options")
def contact_options(q: str | None = None, organization_id: int | None = None):
    with transaction(write=False) as conn:
        return service.options(conn, q, organization_id)


@router.post("/contacts", status_code=201)
def create_contact(body: ContactIn):
    with transaction() as conn:
        return service.create(conn, body)


@router.get("/contacts/{contact_id}")
def get_contact(contact_id: int):
    with transaction(write=False) as conn:
        return service.get(conn, contact_id)


@router.patch("/contacts/{contact_id}")
def update_contact(contact_id: int, body: ContactIn):
    with transaction() as conn:
        return service.update_contact(conn, contact_id, body)


@router.get("/contacts/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: int):
    with transaction(write=False) as conn:
        return service.delete_impact(conn, contact_id)


@router.get("/contacts/{contact_id}/timeline")
def contact_timeline(contact_id: int, offset: int = 0, limit: int = 50):
    with transaction(write=False) as conn:
        return timelines.contact_timeline(conn, contact_id, offset, limit)


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int):
    with transaction() as conn:
        service.delete_contact(conn, contact_id)
    return Response(status_code=204)
