import math
import time
from copy import deepcopy
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import ServiceError
from app.projects.models import Project
from app.projects.schemas import (
    ProjectAdminListResponse,
    ProjectAdminResponse,
    ProjectCreate,
    ProjectPublicListResponse,
    ProjectPublicResponse,
    ProjectUpdate,
    normalize_slug,
)
from app.skills.models import Skill

_PUBLIC_CACHE_TTL_SECONDS = 30.0
_public_cache: dict[str, tuple[float, Any]] = {}


def invalidate_projects_cache() -> None:
    _public_cache.clear()


def _cache_get(key: str) -> Any | None:
    entry = _public_cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() >= expires_at:
        _public_cache.pop(key, None)
        return None
    return deepcopy(value)


def _cache_set(key: str, value: Any) -> None:
    _public_cache[key] = (time.monotonic() + _PUBLIC_CACHE_TTL_SECONDS, deepcopy(value))


async def _slug_exists(
    db: AsyncSession,
    slug: str,
    exclude_project_id: UUID | None = None,
) -> bool:
    stmt = select(Project.id).where(Project.slug == slug)
    if exclude_project_id is not None:
        stmt = stmt.where(Project.id != exclude_project_id)
    result = await db.execute(stmt)
    return result.scalar_one_or_none() is not None


async def _generate_unique_slug(
    db: AsyncSession,
    title: str,
    exclude_project_id: UUID | None = None,
) -> str:
    base_slug = normalize_slug(title)
    candidate = base_slug
    counter = 2

    while await _slug_exists(db, candidate, exclude_project_id=exclude_project_id):
        suffix = f"-{counter}"
        candidate = f"{base_slug[: 200 - len(suffix)]}{suffix}"
        counter += 1

    return candidate


async def _resolve_skills(db: AsyncSession, skill_ids: list[UUID]) -> list[Skill]:
    if not skill_ids:
        return []
    unique_ids = list(dict.fromkeys(skill_ids))
    result = await db.execute(select(Skill).where(Skill.id.in_(unique_ids)))
    skills = list(result.scalars().all())
    if len(skills) != len(unique_ids):
        found_ids = {skill.id for skill in skills}
        missing = [str(skill_id) for skill_id in unique_ids if skill_id not in found_ids]
        raise ServiceError(
            status_code=400,
            detail=f"Unknown skill_ids: {', '.join(missing)}",
        )
    skill_map = {skill.id: skill for skill in skills}
    return [skill_map[skill_id] for skill_id in unique_ids]


async def _load_project_by_id(db: AsyncSession, project_id: UUID) -> Project:
    stmt = (
        select(Project)
        .options(selectinload(Project.skills))
        .execution_options(populate_existing=True)
        .where(Project.id == project_id)
    )
    result = await db.execute(stmt)
    project = result.scalar_one_or_none()
    if project is None:
        raise ServiceError(status_code=404, detail="Project not found")
    return project


async def create_project(db: AsyncSession, payload: ProjectCreate) -> ProjectAdminResponse:
    if payload.slug is not None:
        if await _slug_exists(db, payload.slug):
            raise ServiceError(status_code=409, detail="A project with this slug already exists")
        slug = payload.slug
    else:
        slug = await _generate_unique_slug(db, payload.title)

    skills = await _resolve_skills(db, payload.skill_ids)

    project = Project(
        title=payload.title,
        slug=slug,
        short_description=payload.short_description,
        description=payload.description,
        featured_image=payload.featured_image,
        live_url=payload.live_url,
        github_url=payload.github_url,
        is_featured=payload.is_featured,
        is_published=payload.is_published,
        display_order=payload.display_order,
        skills=skills,
    )
    db.add(project)
    await db.commit()

    reloaded = await _load_project_by_id(db, project.id)
    invalidate_projects_cache()
    return ProjectAdminResponse.model_validate(reloaded)


async def list_admin_projects(
    db: AsyncSession,
    *,
    is_published: bool | None = None,
    is_featured: bool | None = None,
    skill_id: UUID | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> ProjectAdminListResponse:
    filters = []
    if is_published is not None:
        filters.append(Project.is_published == is_published)
    if is_featured is not None:
        filters.append(Project.is_featured == is_featured)
    if skill_id is not None:
        filters.append(Project.skills.any(Skill.id == skill_id))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Project.title.ilike(pattern),
                Project.short_description.ilike(pattern),
            )
        )

    count_stmt = select(func.count(Project.id)).where(*filters)
    total = int((await db.execute(count_stmt)).scalar_one())

    stmt = (
        select(Project)
        .options(selectinload(Project.skills))
        .where(*filters)
        .order_by(Project.display_order.asc(), Project.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    projects = list((await db.execute(stmt)).scalars().all())
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    return ProjectAdminListResponse(
        items=[ProjectAdminResponse.model_validate(p) for p in projects],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


async def list_public_projects(
    db: AsyncSession,
    *,
    is_featured: bool | None = None,
    skill_id: UUID | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> ProjectPublicListResponse:
    normalized_search = search.strip().lower() if search and search.strip() else ""
    cache_key = f"public:list:{is_featured}:{skill_id}:{normalized_search}:{page}:{page_size}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    filters = [Project.is_published.is_(True)]
    if is_featured is not None:
        filters.append(Project.is_featured == is_featured)
    if skill_id is not None:
        filters.append(Project.skills.any(Skill.id == skill_id))
    if normalized_search:
        pattern = f"%{normalized_search}%"
        filters.append(
            or_(
                Project.title.ilike(pattern),
                Project.short_description.ilike(pattern),
            )
        )

    count_stmt = select(func.count(Project.id)).where(*filters)
    total = int((await db.execute(count_stmt)).scalar_one())

    stmt = (
        select(Project)
        .options(selectinload(Project.skills))
        .where(*filters)
        .order_by(Project.display_order.asc(), Project.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    projects = list((await db.execute(stmt)).scalars().all())
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    response = ProjectPublicListResponse(
        items=[ProjectPublicResponse.model_validate(p) for p in projects],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
    _cache_set(cache_key, response)
    return response


async def get_public_project_by_slug(db: AsyncSession, slug: str) -> ProjectPublicResponse:
    normalized = slug.strip().lower()
    cache_key = f"public:slug:{normalized}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    stmt = (
        select(Project)
        .options(selectinload(Project.skills))
        .where(Project.slug == normalized, Project.is_published.is_(True))
    )
    project = (await db.execute(stmt)).scalar_one_or_none()
    if project is None:
        raise ServiceError(status_code=404, detail="Project not found")

    response = ProjectPublicResponse.model_validate(project)
    _cache_set(cache_key, response)
    return response


async def get_admin_project_by_id(db: AsyncSession, project_id: UUID) -> ProjectAdminResponse:
    project = await _load_project_by_id(db, project_id)
    return ProjectAdminResponse.model_validate(project)


async def get_admin_project_by_slug(db: AsyncSession, slug: str) -> ProjectAdminResponse:
    stmt = (
        select(Project)
        .options(selectinload(Project.skills))
        .where(Project.slug == slug.strip().lower())
    )
    project = (await db.execute(stmt)).scalar_one_or_none()
    if project is None:
        raise ServiceError(status_code=404, detail="Project not found")
    return ProjectAdminResponse.model_validate(project)


async def update_project(
    db: AsyncSession,
    project_id: UUID,
    payload: ProjectUpdate,
) -> ProjectAdminResponse:
    project = await _load_project_by_id(db, project_id)
    provided = payload.model_fields_set

    if "slug" in provided and payload.slug is not None:
        if await _slug_exists(db, payload.slug, exclude_project_id=project.id):
            raise ServiceError(status_code=409, detail="A project with this slug already exists")
        project.slug = payload.slug

    scalar_fields = (
        "title",
        "short_description",
        "description",
        "featured_image",
        "live_url",
        "github_url",
        "is_featured",
        "is_published",
        "display_order",
    )
    for field in scalar_fields:
        if field in provided:
            value = getattr(payload, field)
            if value is None and field not in {"live_url", "github_url"}:
                raise ServiceError(status_code=400, detail=f"{field} cannot be null")
            setattr(project, field, value)

    if "skill_ids" in provided and payload.skill_ids is not None:
        project.skills = await _resolve_skills(db, payload.skill_ids)

    await db.commit()
    reloaded = await _load_project_by_id(db, project.id)
    invalidate_projects_cache()
    return ProjectAdminResponse.model_validate(reloaded)


async def set_project_published(
    db: AsyncSession,
    project_id: UUID,
    is_published: bool,
) -> ProjectAdminResponse:
    project = await _load_project_by_id(db, project_id)
    project.is_published = is_published
    await db.commit()
    reloaded = await _load_project_by_id(db, project.id)
    invalidate_projects_cache()
    return ProjectAdminResponse.model_validate(reloaded)


async def set_project_featured(
    db: AsyncSession,
    project_id: UUID,
    is_featured: bool,
) -> ProjectAdminResponse:
    project = await _load_project_by_id(db, project_id)
    project.is_featured = is_featured
    await db.commit()
    reloaded = await _load_project_by_id(db, project.id)
    invalidate_projects_cache()
    return ProjectAdminResponse.model_validate(reloaded)


async def set_project_display_order(
    db: AsyncSession,
    project_id: UUID,
    display_order: int,
) -> ProjectAdminResponse:
    project = await _load_project_by_id(db, project_id)
    project.display_order = display_order
    await db.commit()
    reloaded = await _load_project_by_id(db, project.id)
    invalidate_projects_cache()
    return ProjectAdminResponse.model_validate(reloaded)


async def delete_project(db: AsyncSession, project_id: UUID) -> None:
    project = await _load_project_by_id(db, project_id)
    await db.delete(project)
    await db.commit()
    invalidate_projects_cache()
