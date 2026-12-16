from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Query, UploadFile, status

from app.core.cloudinary import upload_skill_icon
from app.core.dependencies import CurrentAdmin, Database
from app.skills import service
from app.skills.schemas import (
    SkillCreate,
    SkillIconUploadResponse,
    SkillListResponse,
    SkillOrderUpdate,
    SkillResponse,
    SkillUpdate,
)

public_router = APIRouter(prefix="/public/skills", tags=["public skills"])
admin_router = APIRouter(prefix="/admin/skills", tags=["admin skills"])


@public_router.get("", response_model=SkillListResponse)
async def list_public_skills(
    db: Database,
    category: Annotated[str | None, Query(max_length=100)] = None,
) -> SkillListResponse:
    return await service.list_skills(db, category=category, use_cache=True)


@public_router.get("/{skill_id}", response_model=SkillResponse)
async def get_public_skill(
    skill_id: UUID,
    db: Database,
) -> SkillResponse:
    return await service.get_skill_by_id(db, skill_id, use_cache=True)


@admin_router.post(
    "",
    response_model=SkillResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_skill(
    payload: SkillCreate,
    db: Database,
    _admin: CurrentAdmin,
) -> SkillResponse:
    return await service.create_skill(db, payload)


@admin_router.post(
    "/upload-icon",
    response_model=SkillIconUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_icon(
    _admin: CurrentAdmin,
    file: Annotated[UploadFile, File(...)],
) -> SkillIconUploadResponse:
    url = await upload_skill_icon(file)
    return SkillIconUploadResponse(url=url)


@admin_router.get("", response_model=SkillListResponse)
async def list_admin_skills(
    db: Database,
    _admin: CurrentAdmin,
    category: Annotated[str | None, Query(max_length=100)] = None,
) -> SkillListResponse:
    return await service.list_skills(db, category=category, use_cache=False)


@admin_router.get("/{skill_id}", response_model=SkillResponse)
async def get_admin_skill(
    skill_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> SkillResponse:
    return await service.get_skill_by_id(db, skill_id, use_cache=False)


@admin_router.patch("/{skill_id}", response_model=SkillResponse)
async def update_skill(
    skill_id: UUID,
    payload: SkillUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> SkillResponse:
    return await service.update_skill(db, skill_id, payload)


@admin_router.patch("/{skill_id}/order", response_model=SkillResponse)
async def update_skill_display_order(
    skill_id: UUID,
    payload: SkillOrderUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> SkillResponse:
    return await service.set_skill_display_order(db, skill_id, payload.display_order)


@admin_router.delete("/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_skill(
    skill_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> None:
    await service.delete_skill(db, skill_id)
