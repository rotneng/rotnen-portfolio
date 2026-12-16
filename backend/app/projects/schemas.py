import re
from datetime import datetime
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_SLUG_INVALID_RE = re.compile(r"[^a-z0-9-]+")
_MULTI_HYPHEN_RE = re.compile(r"-{2,}")


def _sanitize_plain_text(value: str) -> str:
    cleaned = _HTML_TAG_RE.sub("", value).strip()
    return cleaned


def _validate_http_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("URL must use http:// or https:// with a valid host")
    return cleaned


def normalize_slug(value: str) -> str:
    lowered = value.strip().lower().replace("_", "-").replace(" ", "-")
    cleaned = _SLUG_INVALID_RE.sub("-", lowered)
    cleaned = _MULTI_HYPHEN_RE.sub("-", cleaned).strip("-")
    if not cleaned:
        raise ValueError("Slug must contain alphanumeric characters")
    return cleaned[:200]


class SkillSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    category: str
    icon: str | None = None


class ProjectCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    short_description: str = Field(min_length=5, max_length=500)
    description: str = Field(min_length=10)
    featured_image: str = Field(min_length=1, max_length=500)
    live_url: str | None = Field(default=None, max_length=500)
    github_url: str | None = Field(default=None, max_length=500)
    is_featured: bool = False
    is_published: bool = False
    display_order: int = Field(default=0, ge=0)
    skill_ids: list[UUID] = Field(default_factory=list)

    @field_validator("title", "short_description", mode="before")
    @classmethod
    def clean_plain_fields(cls, value: str) -> str:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("slug", mode="before")
    @classmethod
    def clean_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return None
            return normalize_slug(stripped)
        return value

    @field_validator("featured_image", mode="before")
    @classmethod
    def validate_featured_image(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("featured_image must be a URL string")
        validated = _validate_http_url(value)
        if not validated:
            raise ValueError("featured_image must be a valid http:// or https:// URL")
        return validated

    @field_validator("live_url", "github_url", mode="before")
    @classmethod
    def validate_optional_urls(cls, value: str | None) -> str | None:
        return _validate_http_url(value)


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    slug: str | None = Field(default=None, max_length=200)
    short_description: str | None = Field(default=None, min_length=5, max_length=500)
    description: str | None = Field(default=None, min_length=10)
    featured_image: str | None = Field(default=None, min_length=1, max_length=500)
    live_url: str | None = Field(default=None, max_length=500)
    github_url: str | None = Field(default=None, max_length=500)
    is_featured: bool | None = None
    is_published: bool | None = None
    display_order: int | None = Field(default=None, ge=0)
    skill_ids: list[UUID] | None = None

    @field_validator("title", "short_description", mode="before")
    @classmethod
    def clean_plain_fields(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("slug", mode="before")
    @classmethod
    def clean_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                raise ValueError("Slug cannot be empty")
            return normalize_slug(stripped)
        return value

    @field_validator("featured_image", mode="before")
    @classmethod
    def validate_featured_image(cls, value: str | None) -> str | None:
        if value is None:
            return None
        validated = _validate_http_url(value)
        if not validated:
            raise ValueError("featured_image must be a valid http:// or https:// URL")
        return validated

    @field_validator("live_url", "github_url", mode="before")
    @classmethod
    def validate_optional_urls(cls, value: str | None) -> str | None:
        return _validate_http_url(value)


class ProjectPublishUpdate(BaseModel):
    is_published: bool


class ProjectFeatureUpdate(BaseModel):
    is_featured: bool


class ProjectOrderUpdate(BaseModel):
    display_order: int = Field(ge=0)


class ProjectPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    slug: str
    short_description: str
    description: str
    featured_image: str
    live_url: str | None
    github_url: str | None
    is_featured: bool
    display_order: int
    skills: list[SkillSummary]
    created_at: datetime
    updated_at: datetime


class ProjectAdminResponse(ProjectPublicResponse):
    is_published: bool


class ProjectPublicListResponse(BaseModel):
    items: list[ProjectPublicResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class ProjectAdminListResponse(BaseModel):
    items: list[ProjectAdminResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class ProjectImageUploadResponse(BaseModel):
    url: str
