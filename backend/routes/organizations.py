"""Organizations API (spec 3.5). Fixed paths come before /{org_id}."""

from fastapi import APIRouter, Response

from backend.db import transaction
from backend.schemas import OrganizationIn
from backend.services import organizations as service

router = APIRouter(prefix="/api")


@router.get("/organizations")
def list_organizations(
    q: str | None = None, sort: str = "name", dir: str = "asc", page: int = 1, size: int = 25
):
    with transaction(write=False) as conn:
        return service.list_organizations(conn, q, sort, dir, page, size)


@router.get("/organizations/options")
def organization_options(q: str | None = None):
    with transaction(write=False) as conn:
        return service.options(conn, q)


@router.get("/industries")
def industries():
    with transaction(write=False) as conn:
        return service.industries(conn)


@router.post("/organizations", status_code=201)
def create_organization(body: OrganizationIn):
    with transaction() as conn:
        return service.create(conn, body)


@router.get("/organizations/{org_id}")
def get_organization(org_id: int):
    with transaction(write=False) as conn:
        return service.get(conn, org_id)


@router.patch("/organizations/{org_id}")
def update_organization(org_id: int, body: OrganizationIn):
    with transaction() as conn:
        return service.update_organization(conn, org_id, body)


@router.get("/organizations/{org_id}/delete-impact")
def organization_delete_impact(org_id: int):
    with transaction(write=False) as conn:
        return service.delete_impact(conn, org_id)


@router.delete("/organizations/{org_id}", status_code=204)
def delete_organization(org_id: int):
    with transaction() as conn:
        service.delete_organization(conn, org_id)
    return Response(status_code=204)
