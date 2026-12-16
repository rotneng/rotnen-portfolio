import re
from datetime import datetime
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _sanitize_plain_text(value: str) -> str:
    return _HTML_TAG_RE.sub("", value).strip()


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


class SiteSettingsUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    professional_title: str | None = Field(default=None, min_length=1, max_length=200)
    hero_intro: str | None = Field(default=None, max_length=1000)
    availability_text: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, min_length=1, max_length=5000)
    profile_image: str | None = Field(default=None, max_length=500)
    cv_url: str | None = Field(default=None, max_length=500)
    email: EmailStr | None = None
    location: str | None = Field(default=None, max_length=200)
    github_url: str | None = Field(default=None, max_length=500)
    linkedin_url: str | None = Field(default=None, max_length=500)
    twitter_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name", "professional_title", mode="before")
    @classmethod
    def clean_required_text(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("location", "availability_text", mode="before")
    @classmethod
    def clean_optional_short_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = _sanitize_plain_text(value)
            return cleaned or None
        return value

    @field_validator("bio", mode="before")
    @classmethod
    def clean_bio(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("hero_intro", mode="before")
    @classmethod
    def clean_hero_intro(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator(
        "profile_image",
        "cv_url",
        "github_url",
        "linkedin_url",
        "twitter_url",
        mode="before",
    )
    @classmethod
    def validate_urls(cls, value: str | None) -> str | None:
        return _validate_http_url(value)


class SiteSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    full_name: str
    professional_title: str
    hero_intro: str | None = None
    availability_text: str | None = None
    bio: str
    profile_image: str | None = None
    cv_url: str | None = None
    email: str
    location: str | None = None
    github_url: str | None = None
    linkedin_url: str | None = None
    twitter_url: str | None = None
    updated_at: datetime | None = None
    is_configured: bool = True


class ProfileImageUploadResponse(BaseModel):
    profile_image: str
    settings: SiteSettingsResponse | None = None
