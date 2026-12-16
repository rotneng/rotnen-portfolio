from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import CurrentAdmin, Database
from app.experience import service
from app.experience.schemas import (
    ExperienceCreate,
    ExperienceListResponse,
    ExperienceOrderUpdate,
    ExperienceResponse,
    ExperienceUpdate,
)

public_router = APIRouter(prefix="/public/experience", tags=["public experience"])
admin_router = APIRouter(prefix="/admin/experience", tags=["admin experience"])


@public_router.get("", response_model=ExperienceListResponse)
async def list_public_experiences(db: Database) -> ExperienceListResponse:
    return await service.list_experiences(db, use_cache=True)


@public_router.get("/{experience_id}", response_model=ExperienceResponse)
async def get_public_experience(
    experience_id: UUID,
    db: Database,
) -> ExperienceResponse:
    return await service.get_experience_by_id(db, experience_id, use_cache=True)


@admin_router.post(
    "",
    response_model=ExperienceResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_experience(
    payload: ExperienceCreate,
    db: Database,
    _admin: CurrentAdmin,
) -> ExperienceResponse:
    return await service.create_experience(db, payload)


@admin_router.get("", response_model=ExperienceListResponse)
async def list_admin_experiences(
    db: Database,
    _admin: CurrentAdmin,
) -> ExperienceListResponse:
    return await service.list_experiences(db, use_cache=False)


@admin_router.get("/{experience_id}", response_model=ExperienceResponse)
async def get_admin_experience(
    experience_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> ExperienceResponse:
    return await service.get_experience_by_id(db, experience_id, use_cache=False)


@admin_router.patch("/{experience_id}", response_model=ExperienceResponse)
async def update_experience(
    experience_id: UUID,
    payload: ExperienceUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ExperienceResponse:
    return await service.update_experience(db, experience_id, payload)


@admin_router.patch("/{experience_id}/order", response_model=ExperienceResponse)
async def update_experience_display_order(
    experience_id: UUID,
    payload: ExperienceOrderUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ExperienceResponse:
    return await service.set_experience_display_order(db, experience_id, payload.display_order)


@admin_router.delete("/{experience_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_experience(
    experience_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> None:
    await service.delete_experience(db, experience_id)
