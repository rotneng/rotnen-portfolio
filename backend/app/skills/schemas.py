import re
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_DANGEROUS_SCHEME_RE = re.compile(r"^\s*(javascript|data|vbscript)\s*:", re.IGNORECASE)


def _sanitize_plain_text(value: str) -> str:
    return _HTML_TAG_RE.sub("", value).strip()


def _validate_icon(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = _sanitize_plain_text(value)
    if not cleaned:
        return None
    if _DANGEROUS_SCHEME_RE.match(cleaned):
        raise ValueError("Icon cannot use javascript:, data:, or vbscript: URLs")
    if "://" in cleaned:
        parsed = urlparse(cleaned)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("Icon URL must use http:// or https:// with a valid host")
    return cleaned


class SkillCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=100)
    icon: str | None = Field(default=None, max_length=255)
    display_order: int = Field(default=0, ge=0)

    @field_validator("name", "category", mode="before")
    @classmethod
    def clean_required_text(cls, value: str) -> str:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("icon", mode="before")
    @classmethod
    def clean_icon(cls, value: str | None) -> str | None:
        return _validate_icon(value)


class SkillUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    icon: str | None = Field(default=None, max_length=255)
    display_order: int | None = Field(default=None, ge=0)

    @field_validator("name", "category", mode="before")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("icon", mode="before")
    @classmethod
    def clean_icon(cls, value: str | None) -> str | None:
        return _validate_icon(value)


class SkillOrderUpdate(BaseModel):
    display_order: int = Field(ge=0)


class SkillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    category: str
    icon: str | None
    display_order: int


class SkillCategoryGroup(BaseModel):
    category: str
    skills: list[SkillResponse]


class SkillListResponse(BaseModel):
    items: list[SkillResponse]
    categories: list[SkillCategoryGroup]
    total: int


class SkillIconUploadResponse(BaseModel):
    url: str
