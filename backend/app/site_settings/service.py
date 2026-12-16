import time
from copy import deepcopy
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ServiceError
from app.site_settings.models import SiteSettings
from app.site_settings.schemas import (
    ProfileImageUploadResponse,
    SiteSettingsResponse,
    SiteSettingsUpdate,
)

_PUBLIC_CACHE_TTL_SECONDS = 30.0
_settings_cache: dict[str, tuple[float, Any]] = {}


def invalidate_site_settings_cache() -> None:
    _settings_cache.clear()


def _cache_get(key: str) -> Any | None:
    entry = _settings_cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _settings_cache.pop(key, None)
        return None
    return deepcopy(value)


def _cache_set(key: str, value: Any) -> None:
    _settings_cache[key] = (time.monotonic() + _PUBLIC_CACHE_TTL_SECONDS, deepcopy(value))


async def _load_singleton(db: AsyncSession) -> SiteSettings | None:
    stmt = select(SiteSettings).order_by(SiteSettings.updated_at.desc()).limit(1)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


def _empty_settings_response() -> SiteSettingsResponse:
    return SiteSettingsResponse(
        full_name="",
        professional_title="",
        bio="",
        profile_image=None,
        email="",
        location=None,
        github_url=None,
        linkedin_url=None,
        twitter_url=None,
        updated_at=None,
        is_configured=False,
    )


async def get_site_settings(
    db: AsyncSession,
    *,
    use_cache: bool = False,
) -> SiteSettingsResponse:
    cache_key = "site_settings:public"
    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    record = await _load_singleton(db)
    response = (
        _empty_settings_response()
        if record is None
        else SiteSettingsResponse.model_validate(record)
    )
    if use_cache:
        _cache_set(cache_key, response)
    return response


async def upsert_site_settings(
    db: AsyncSession,
    payload: SiteSettingsUpdate,
) -> SiteSettingsResponse:
    record = await _load_singleton(db)
    provided = payload.model_fields_set

    required_fields = ("full_name", "professional_title", "bio", "email")

    if record is None:
        missing = [
            field for field in required_fields if getattr(payload, field) is None
        ]
        if missing:
            raise ServiceError(
                status_code=400,
                detail=(
                    "Initial site settings require: "
                    f"{', '.join(missing)}"
                ),
            )
        record = SiteSettings(
            full_name=payload.full_name or "",
            professional_title=payload.professional_title or "",
            bio=payload.bio or "",
            profile_image=payload.profile_image,
            email=str(payload.email),
            location=payload.location,
            github_url=payload.github_url,
            linkedin_url=payload.linkedin_url,
            twitter_url=payload.twitter_url,
        )
        db.add(record)
    else:
        for field in required_fields:
            if field in provided and getattr(payload, field) is None:
                raise ServiceError(status_code=400, detail=f"{field} cannot be null")

        updatable_fields = (
            "full_name",
            "professional_title",
            "bio",
            "profile_image",
            "location",
            "github_url",
            "linkedin_url",
            "twitter_url",
        )
        for field in updatable_fields:
            if field in provided:
                setattr(record, field, getattr(payload, field))
        if "email" in provided and payload.email is not None:
            record.email = str(payload.email)

    await db.commit()
    await db.refresh(record)
    invalidate_site_settings_cache()
    return SiteSettingsResponse.model_validate(record)


async def update_profile_image(
    db: AsyncSession,
    image_url: str,
) -> ProfileImageUploadResponse:
    record = await _load_singleton(db)
    if record is None:
        return ProfileImageUploadResponse(profile_image=image_url, settings=None)

    record.profile_image = image_url
    await db.commit()
    await db.refresh(record)
    invalidate_site_settings_cache()
    return ProfileImageUploadResponse(
        profile_image=image_url,
        settings=SiteSettingsResponse.model_validate(record),
    )
