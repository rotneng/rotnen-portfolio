import time
from copy import deepcopy
from typing import Any
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ServiceError
from app.projects.models import project_skills
from app.projects.service import invalidate_projects_cache
from app.skills.models import Skill
from app.skills.schemas import (
    SkillCategoryGroup,
    SkillCreate,
    SkillListResponse,
    SkillResponse,
    SkillUpdate,
)

_PUBLIC_CACHE_TTL_SECONDS = 30.0
_skills_cache: dict[str, tuple[float, Any]] = {}


def invalidate_skills_cache() -> None:
    _skills_cache.clear()


def _cache_get(key: str) -> Any | None:
    entry = _skills_cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _skills_cache.pop(key, None)
        return None
    return deepcopy(value)


def _cache_set(key: str, value: Any) -> None:
    _skills_cache[key] = (time.monotonic() + _PUBLIC_CACHE_TTL_SECONDS, deepcopy(value))


async def _skill_exists(
    db: AsyncSession,
    name: str,
    category: str,
    exclude_skill_id: UUID | None = None,
) -> bool:
    stmt = select(Skill.id).where(
        func.lower(Skill.name) == name.lower(),
        func.lower(Skill.category) == category.lower(),
    )
    if exclude_skill_id is not None:
        stmt = stmt.where(Skill.id != exclude_skill_id)
    result = await db.execute(stmt)
    return result.scalar_one_or_none() is not None


async def _load_skill_by_id(db: AsyncSession, skill_id: UUID) -> Skill:
    result = await db.execute(select(Skill).where(Skill.id == skill_id))
    skill = result.scalar_one_or_none()
    if skill is None:
        raise ServiceError(status_code=404, detail="Skill not found")
    return skill


def _build_skill_list_response(skills: list[Skill]) -> SkillListResponse:
    items = [SkillResponse.model_validate(skill) for skill in skills]
    grouped: dict[str, list[SkillResponse]] = {}
    for item in items:
        grouped.setdefault(item.category, []).append(item)

    categories = [
        SkillCategoryGroup(category=category, skills=group)
        for category, group in grouped.items()
    ]
    return SkillListResponse(items=items, categories=categories, total=len(items))


async def create_skill(db: AsyncSession, payload: SkillCreate) -> SkillResponse:
    if await _skill_exists(db, payload.name, payload.category):
        raise ServiceError(
            status_code=409,
            detail="A skill with this name already exists in this category",
        )

    skill = Skill(
        name=payload.name,
        category=payload.category,
        icon=payload.icon,
        display_order=payload.display_order,
    )
    db.add(skill)
    await db.commit()
    await db.refresh(skill)
    invalidate_skills_cache()
    return SkillResponse.model_validate(skill)


async def list_skills(
    db: AsyncSession,
    *,
    category: str | None = None,
    use_cache: bool = False,
) -> SkillListResponse:
    normalized_category = category.strip().lower() if category and category.strip() else ""
    cache_key = f"skills:list:{normalized_category}"

    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    stmt = select(Skill)
    if normalized_category:
        stmt = stmt.where(func.lower(Skill.category) == normalized_category)
    stmt = stmt.order_by(Skill.display_order.asc(), Skill.name.asc())

    skills = list((await db.execute(stmt)).scalars().all())
    response = _build_skill_list_response(skills)

    if use_cache:
        _cache_set(cache_key, response)
    return response


async def get_skill_by_id(
    db: AsyncSession,
    skill_id: UUID,
    *,
    use_cache: bool = False,
) -> SkillResponse:
    cache_key = f"skills:id:{skill_id}"
    if use_cache:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    skill = await _load_skill_by_id(db, skill_id)
    response = SkillResponse.model_validate(skill)
    if use_cache:
        _cache_set(cache_key, response)
    return response


async def update_skill(
    db: AsyncSession,
    skill_id: UUID,
    payload: SkillUpdate,
) -> SkillResponse:
    skill = await _load_skill_by_id(db, skill_id)
    provided = payload.model_fields_set

    new_name = skill.name
    new_category = skill.category

    if "name" in provided:
        if payload.name is None:
            raise ServiceError(status_code=400, detail="name cannot be null")
        new_name = payload.name

    if "category" in provided:
        if payload.category is None:
            raise ServiceError(status_code=400, detail="category cannot be null")
        new_category = payload.category

    if ("name" in provided or "category" in provided) and await _skill_exists(
        db,
        new_name,
        new_category,
        exclude_skill_id=skill.id,
    ):
        raise ServiceError(
            status_code=409,
            detail="A skill with this name already exists in this category",
        )

    skill.name = new_name
    skill.category = new_category

    if "icon" in provided:
        skill.icon = payload.icon

    if "display_order" in provided:
        if payload.display_order is None:
            raise ServiceError(status_code=400, detail="display_order cannot be null")
        skill.display_order = payload.display_order

    await db.commit()
    await db.refresh(skill)
    invalidate_skills_cache()
    invalidate_projects_cache()
    return SkillResponse.model_validate(skill)


async def set_skill_display_order(
    db: AsyncSession,
    skill_id: UUID,
    display_order: int,
) -> SkillResponse:
    skill = await _load_skill_by_id(db, skill_id)
    skill.display_order = display_order
    await db.commit()
    await db.refresh(skill)
    invalidate_skills_cache()
    return SkillResponse.model_validate(skill)


async def delete_skill(db: AsyncSession, skill_id: UUID) -> None:
    skill = await _load_skill_by_id(db, skill_id)
    # Remove only the project_skills link rows so associated projects remain intact.
    await db.execute(delete(project_skills).where(project_skills.c.skill_id == skill.id))
    await db.delete(skill)
    await db.commit()
    invalidate_skills_cache()
    invalidate_projects_cache()
