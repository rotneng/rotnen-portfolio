from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Query, UploadFile, status

from app.core.cloudinary import upload_project_image
from app.core.dependencies import CurrentAdmin, Database
from app.projects import service
from app.projects.schemas import (
    ProjectAdminListResponse,
    ProjectAdminResponse,
    ProjectCreate,
    ProjectFeatureUpdate,
    ProjectImageUploadResponse,
    ProjectOrderUpdate,
    ProjectPublicListResponse,
    ProjectPublicResponse,
    ProjectPublishUpdate,
    ProjectUpdate,
)

public_router = APIRouter(prefix="/public/projects", tags=["public projects"])
admin_router = APIRouter(prefix="/admin/projects", tags=["admin projects"])


@public_router.get("", response_model=ProjectPublicListResponse)
async def list_public_projects(
    db: Database,
    is_featured: Annotated[bool | None, Query()] = None,
    skill_id: Annotated[UUID | None, Query()] = None,
    search: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 20,
) -> ProjectPublicListResponse:
    return await service.list_public_projects(
        db,
        is_featured=is_featured,
        skill_id=skill_id,
        search=search,
        page=page,
        page_size=page_size,
    )


@public_router.get("/{slug}", response_model=ProjectPublicResponse)
async def get_public_project_by_slug(
    slug: str,
    db: Database,
) -> ProjectPublicResponse:
    return await service.get_public_project_by_slug(db, slug)


@admin_router.post(
    "",
    response_model=ProjectAdminResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_project(
    payload: ProjectCreate,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.create_project(db, payload)


@admin_router.post(
    "/upload-image",
    response_model=ProjectImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_image(
    _admin: CurrentAdmin,
    file: Annotated[UploadFile, File(...)],
) -> ProjectImageUploadResponse:
    url = await upload_project_image(file)
    return ProjectImageUploadResponse(url=url)


@admin_router.get("", response_model=ProjectAdminListResponse)
async def list_admin_projects(
    db: Database,
    _admin: CurrentAdmin,
    is_published: Annotated[bool | None, Query()] = None,
    is_featured: Annotated[bool | None, Query()] = None,
    skill_id: Annotated[UUID | None, Query()] = None,
    search: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ProjectAdminListResponse:
    return await service.list_admin_projects(
        db,
        is_published=is_published,
        is_featured=is_featured,
        skill_id=skill_id,
        search=search,
        page=page,
        page_size=page_size,
    )


@admin_router.get("/slug/{slug}", response_model=ProjectAdminResponse)
async def get_admin_project_by_slug(
    slug: str,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.get_admin_project_by_slug(db, slug)


@admin_router.get("/{project_id}", response_model=ProjectAdminResponse)
async def get_admin_project_by_id(
    project_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.get_admin_project_by_id(db, project_id)


@admin_router.patch("/{project_id}", response_model=ProjectAdminResponse)
async def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.update_project(db, project_id, payload)


@admin_router.patch("/{project_id}/publish", response_model=ProjectAdminResponse)
async def update_project_publish_state(
    project_id: UUID,
    payload: ProjectPublishUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.set_project_published(db, project_id, payload.is_published)


@admin_router.patch("/{project_id}/feature", response_model=ProjectAdminResponse)
async def update_project_featured_state(
    project_id: UUID,
    payload: ProjectFeatureUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.set_project_featured(db, project_id, payload.is_featured)


@admin_router.patch("/{project_id}/order", response_model=ProjectAdminResponse)
async def update_project_display_order(
    project_id: UUID,
    payload: ProjectOrderUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ProjectAdminResponse:
    return await service.set_project_display_order(db, project_id, payload.display_order)


@admin_router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> None:
    await service.delete_project(db, project_id)
