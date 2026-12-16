import time
from copy import deepcopy
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ServiceError
from app.education.models import Education
from app.education.schemas import (
    EducationCreate,
    EducationListResponse,
    EducationResponse,
    EducationUpdate,
)

_PUBLIC_CACHE_TTL_SECONDS = 30.0
_education_cache: dict[str, tuple[float, Any]] = {}


def invalidate_education_cache() -> None:
    _education_cache.clear()


def _cache_get(key: str) -> Any | None:
    entry = _education_cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _education_cache.pop(key, None)
        return None
    return deepcopy(value)


def _cache_set(key: str, value: Any) -> None:
    _education_cache[key] = (time.monotonic() + _PUBLIC_CACHE_TTL_SECONDS, deepcopy(value))


async def _load_education_by_id(db: AsyncSession, education_id: UUID) -> Education:
    result = await db.execute(select(Education).where(Education.id == education_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise ServiceError(status_code=404, detail="Education record not found")
    return record


async def create_education(db: AsyncSession, payload: EducationCreate) -> EducationResponse:
    record = Education(
        institution=payload.institution,
        qualification=payload.qualification,
        field_of_study=payload.field_of_study,
        start_date=payload.start_date,
        end_date=payload.end_date,
        description=payload.description,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    invalidate_education_cache()
    return EducationResponse.model_validate(record)


async def list_education(
    db: AsyncSession,
    *,
    use_cache: bool = False,
) -> EducationListResponse:
    cache_key = "education:list"
    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    stmt = select(Education).order_by(
        Education.start_date.desc().nullslast(),
        Education.end_date.desc().nullslast(),
        Education.institution.asc(),
    )
    records = list((await db.execute(stmt)).scalars().all())
    response = EducationListResponse(
        items=[EducationResponse.model_validate(r) for r in records],
        total=len(records),
    )
    if use_cache:
        _cache_set(cache_key, response)
    return response


async def get_education_by_id(
    db: AsyncSession,
    education_id: UUID,
    *,
    use_cache: bool = False,
) -> EducationResponse:
    cache_key = f"education:id:{education_id}"
    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    record = await _load_education_by_id(db, education_id)
    response = EducationResponse.model_validate(record)
    if use_cache:
        _cache_set(cache_key, response)
    return response


async def update_education(
    db: AsyncSession,
    education_id: UUID,
    payload: EducationUpdate,
) -> EducationResponse:
    record = await _load_education_by_id(db, education_id)
    provided = payload.model_fields_set

    for field in ("institution", "qualification", "field_of_study"):
        if field in provided and getattr(payload, field) is None:
            raise ServiceError(status_code=400, detail=f"{field} cannot be null")

    new_start = payload.start_date if "start_date" in provided else record.start_date
    new_end = payload.end_date if "end_date" in provided else record.end_date

    if new_start is not None and new_end is not None and new_end < new_start:
        raise ServiceError(
            status_code=422,
            detail="end_date cannot be earlier than start_date",
        )

    for field in ("institution", "qualification", "field_of_study", "description"):
        if field in provided:
            setattr(record, field, getattr(payload, field))

    record.start_date = new_start
    record.end_date = new_end

    await db.commit()
    await db.refresh(record)
    invalidate_education_cache()
    return EducationResponse.model_validate(record)


async def delete_education(db: AsyncSession, education_id: UUID) -> None:
    record = await _load_education_by_id(db, education_id)
    await db.delete(record)
    await db.commit()
    invalidate_education_cache()
