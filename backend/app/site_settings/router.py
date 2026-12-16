from typing import Annotated

from fastapi import APIRouter, File, UploadFile

from app.core.cloudinary import upload_cv_document, upload_profile_image
from app.core.dependencies import CurrentAdmin, Database
from app.site_settings import service
from app.site_settings.schemas import (
    CvUploadResponse,
    ProfileImageUploadResponse,
    SiteSettingsResponse,
    SiteSettingsUpdate,
)

public_router = APIRouter(prefix="/public/settings", tags=["public settings"])
admin_router = APIRouter(prefix="/admin/settings", tags=["admin settings"])


@public_router.get("", response_model=SiteSettingsResponse)
async def get_public_site_settings(db: Database) -> SiteSettingsResponse:
    return await service.get_site_settings(db, use_cache=True)


@admin_router.get("", response_model=SiteSettingsResponse)
async def get_admin_site_settings(
    db: Database,
    _admin: CurrentAdmin,
) -> SiteSettingsResponse:
    return await service.get_site_settings(db, use_cache=False)


@admin_router.put("", response_model=SiteSettingsResponse)
@admin_router.patch("", response_model=SiteSettingsResponse)
async def update_site_settings(
    payload: SiteSettingsUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> SiteSettingsResponse:
    return await service.upsert_site_settings(db, payload)


@admin_router.post("/profile-image", response_model=ProfileImageUploadResponse)
async def upload_and_update_profile_image(
    db: Database,
    _admin: CurrentAdmin,
    file: Annotated[UploadFile, File(...)],
) -> ProfileImageUploadResponse:
    url = await upload_profile_image(file)
    return await service.update_profile_image(db, url)


@admin_router.post("/cv", response_model=CvUploadResponse)
async def upload_and_update_cv(
    db: Database,
    _admin: CurrentAdmin,
    file: Annotated[UploadFile, File(...)],
) -> CvUploadResponse:
    url = await upload_cv_document(file)
    return await service.update_cv_url(db, url)
