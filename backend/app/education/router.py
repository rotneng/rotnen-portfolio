from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import CurrentAdmin, Database
from app.education import service
from app.education.schemas import (
    EducationCreate,
    EducationListResponse,
    EducationResponse,
    EducationUpdate,
)

public_router = APIRouter(prefix="/public/education", tags=["public education"])
admin_router = APIRouter(prefix="/admin/education", tags=["admin education"])


@public_router.get("", response_model=EducationListResponse)
async def list_public_education(db: Database) -> EducationListResponse:
    return await service.list_education(db, use_cache=True)


@public_router.get("/{education_id}", response_model=EducationResponse)
async def get_public_education(
    education_id: UUID,
    db: Database,
) -> EducationResponse:
    return await service.get_education_by_id(db, education_id, use_cache=True)


@admin_router.post(
    "",
    response_model=EducationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_education(
    payload: EducationCreate,
    db: Database,
    _admin: CurrentAdmin,
) -> EducationResponse:
    return await service.create_education(db, payload)


@admin_router.get("", response_model=EducationListResponse)
async def list_admin_education(
    db: Database,
    _admin: CurrentAdmin,
) -> EducationListResponse:
    return await service.list_education(db, use_cache=False)


@admin_router.get("/{education_id}", response_model=EducationResponse)
async def get_admin_education(
    education_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> EducationResponse:
    return await service.get_education_by_id(db, education_id, use_cache=False)


@admin_router.patch("/{education_id}", response_model=EducationResponse)
async def update_education(
    education_id: UUID,
    payload: EducationUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> EducationResponse:
    return await service.update_education(db, education_id, payload)


@admin_router.delete("/{education_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_education(
    education_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> None:
    await service.delete_education(db, education_id)
