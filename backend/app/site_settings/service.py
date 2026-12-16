from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import TTLCache
from app.core.exceptions import ServiceError
from app.site_settings.models import SiteSettings
from app.site_settings.schemas import (
    CvUploadResponse,
    ProfileImageUploadResponse,
    SiteSettingsResponse,
    SiteSettingsUpdate,
)

_settings_cache = TTLCache(ttl_seconds=30.0)


def invalidate_site_settings_cache() -> None:
    _settings_cache.clear()


async def _load_singleton(db: AsyncSession) -> SiteSettings | None:
    stmt = select(SiteSettings).order_by(SiteSettings.updated_at.desc()).limit(1)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


def _empty_settings_response() -> SiteSettingsResponse:
    return SiteSettingsResponse(
        full_name="",
        professional_title="",
        hero_intro=None,
        availability_text=None,
        hero_metrics=None,
        hero_technologies=None,
        about_pillars=None,
        bio="",
        profile_image=None,
        cv_url=None,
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
        cached = _settings_cache.get(cache_key)
        if cached is not None:
            return cached

    record = await _load_singleton(db)
    response = (
        _empty_settings_response()
        if record is None
        else SiteSettingsResponse.model_validate(record)
    )
    if use_cache:
        _settings_cache.set(cache_key, response)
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
            hero_intro=payload.hero_intro,
            availability_text=payload.availability_text,
            hero_metrics=(
                [item.model_dump() for item in payload.hero_metrics]
                if payload.hero_metrics is not None
                else None
            ),
            hero_technologies=payload.hero_technologies,
            about_pillars=(
                [item.model_dump() for item in payload.about_pillars]
                if payload.about_pillars is not None
                else None
            ),
            bio=payload.bio or "",
            profile_image=payload.profile_image,
            cv_url=payload.cv_url,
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
            "hero_intro",
            "availability_text",
            "hero_technologies",
            "bio",
            "profile_image",
            "cv_url",
            "location",
            "github_url",
            "linkedin_url",
            "twitter_url",
        )
        for field in updatable_fields:
            if field in provided:
                setattr(record, field, getattr(payload, field))
        if "hero_metrics" in provided:
            record.hero_metrics = (
                [item.model_dump() for item in payload.hero_metrics]
                if payload.hero_metrics is not None
                else None
            )
        if "about_pillars" in provided:
            record.about_pillars = (
                [item.model_dump() for item in payload.about_pillars]
                if payload.about_pillars is not None
                else None
            )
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


async def update_cv_url(
    db: AsyncSession,
    cv_url: str,
) -> CvUploadResponse:
    record = await _load_singleton(db)
    if record is None:
        return CvUploadResponse(cv_url=cv_url, settings=None)

    record.cv_url = cv_url
    await db.commit()
    await db.refresh(record)
    invalidate_site_settings_cache()
    return CvUploadResponse(
        cv_url=cv_url,
        settings=SiteSettingsResponse.model_validate(record),
    )
