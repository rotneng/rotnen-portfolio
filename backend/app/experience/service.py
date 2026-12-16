import time
from copy import deepcopy
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ServiceError
from app.experience.models import Experience
from app.experience.schemas import (
    ExperienceCreate,
    ExperienceListResponse,
    ExperienceResponse,
    ExperienceUpdate,
)

_PUBLIC_CACHE_TTL_SECONDS = 30.0
_experience_cache: dict[str, tuple[float, Any]] = {}


def invalidate_experience_cache() -> None:
    _experience_cache.clear()


def _cache_get(key: str) -> Any | None:
    entry = _experience_cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _experience_cache.pop(key, None)
        return None
    return deepcopy(value)


def _cache_set(key: str, value: Any) -> None:
    _experience_cache[key] = (time.monotonic() + _PUBLIC_CACHE_TTL_SECONDS, deepcopy(value))


async def _load_experience_by_id(db: AsyncSession, experience_id: UUID) -> Experience:
    result = await db.execute(select(Experience).where(Experience.id == experience_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise ServiceError(status_code=404, detail="Experience record not found")
    return record


async def create_experience(db: AsyncSession, payload: ExperienceCreate) -> ExperienceResponse:
    record = Experience(
        company=payload.company,
        position=payload.position,
        employment_type=payload.employment_type,
        location=payload.location,
        description=payload.description,
        start_date=payload.start_date,
        end_date=payload.end_date,
        is_current=payload.is_current,
        display_order=payload.display_order,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    invalidate_experience_cache()
    return ExperienceResponse.model_validate(record)


async def list_experiences(
    db: AsyncSession,
    *,
    use_cache: bool = False,
) -> ExperienceListResponse:
    cache_key = "experience:list"
    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    stmt = select(Experience).order_by(
        Experience.display_order.asc(),
        Experience.start_date.desc(),
    )
    records = list((await db.execute(stmt)).scalars().all())
    response = ExperienceListResponse(
        items=[ExperienceResponse.model_validate(r) for r in records],
        total=len(records),
    )
    if use_cache:
        _cache_set(cache_key, response)
    return response


async def get_experience_by_id(
    db: AsyncSession,
    experience_id: UUID,
    *,
    use_cache: bool = False,
) -> ExperienceResponse:
    cache_key = f"experience:id:{experience_id}"
    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    record = await _load_experience_by_id(db, experience_id)
    response = ExperienceResponse.model_validate(record)
    if use_cache:
        _cache_set(cache_key, response)
    return response


async def update_experience(
    db: AsyncSession,
    experience_id: UUID,
    payload: ExperienceUpdate,
) -> ExperienceResponse:
    record = await _load_experience_by_id(db, experience_id)
    provided = payload.model_fields_set

    non_nullable = (
        "company",
        "position",
        "employment_type",
        "description",
        "start_date",
        "is_current",
        "display_order",
    )
    for field in non_nullable:
        if field in provided and getattr(payload, field) is None:
            raise ServiceError(status_code=400, detail=f"{field} cannot be null")

    new_start = payload.start_date if "start_date" in provided else record.start_date
    new_is_current = payload.is_current if "is_current" in provided else record.is_current
    if "end_date" in provided:
        new_end = payload.end_date
    elif new_is_current:
        new_end = None
    else:
        new_end = record.end_date

    if new_is_current and new_end is not None:
        raise ServiceError(
            status_code=422,
            detail="Current employment records cannot have an end_date",
        )
    if new_end is not None and new_start is not None and new_end < new_start:
        raise ServiceError(
            status_code=422,
            detail="end_date cannot be earlier than start_date",
        )

    scalar_fields = (
        "company",
        "position",
        "employment_type",
        "location",
        "description",
        "display_order",
    )
    for field in scalar_fields:
        if field in provided:
            setattr(record, field, getattr(payload, field))

    record.start_date = new_start  # type: ignore[assignment]
    record.end_date = new_end
    record.is_current = new_is_current  # type: ignore[assignment]

    await db.commit()
    await db.refresh(record)
    invalidate_experience_cache()
    return ExperienceResponse.model_validate(record)


async def set_experience_display_order(
    db: AsyncSession,
    experience_id: UUID,
    display_order: int,
) -> ExperienceResponse:
    record = await _load_experience_by_id(db, experience_id)
    record.display_order = display_order
    await db.commit()
    await db.refresh(record)
    invalidate_experience_cache()
    return ExperienceResponse.model_validate(record)


async def delete_experience(db: AsyncSession, experience_id: UUID) -> None:
    record = await _load_experience_by_id(db, experience_id)
    await db.delete(record)
    await db.commit()
    invalidate_experience_cache()
