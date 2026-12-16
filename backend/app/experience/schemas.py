import re
from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EmploymentType = Literal[
    "full_time",
    "part_time",
    "contract",
    "freelance",
    "internship",
    "volunteer",
]

_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _sanitize_plain_text(value: str) -> str:
    return _HTML_TAG_RE.sub("", value).strip()


class ExperienceCreate(BaseModel):
    company: str = Field(min_length=1, max_length=200)
    position: str = Field(min_length=1, max_length=200)
    employment_type: EmploymentType
    location: str | None = Field(default=None, max_length=200)
    description: str = Field(min_length=5)
    start_date: date
    end_date: date | None = None
    is_current: bool = False
    display_order: int = Field(default=0, ge=0)

    @field_validator("company", "position", mode="before")
    @classmethod
    def clean_required_text(cls, value: str) -> str:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("location", mode="before")
    @classmethod
    def clean_location(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = _sanitize_plain_text(value)
            return cleaned or None
        return value

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def validate_dates(self) -> "ExperienceCreate":
        if self.is_current and self.end_date is not None:
            raise ValueError("Current employment records cannot have an end_date")
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date")
        return self


class ExperienceUpdate(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=200)
    position: str | None = Field(default=None, min_length=1, max_length=200)
    employment_type: EmploymentType | None = None
    location: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, min_length=5)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None
    display_order: int | None = Field(default=None, ge=0)

    @field_validator("company", "position", mode="before")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("location", mode="before")
    @classmethod
    def clean_location(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = _sanitize_plain_text(value)
            return cleaned or None
        return value

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def validate_dates(self) -> "ExperienceUpdate":
        if self.is_current is True and self.end_date is not None:
            raise ValueError("Current employment records cannot have an end_date")
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date cannot be earlier than start_date")
        return self


class ExperienceOrderUpdate(BaseModel):
    display_order: int = Field(ge=0)


class ExperienceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    company: str
    position: str
    employment_type: EmploymentType
    location: str | None
    description: str
    start_date: date
    end_date: date | None
    is_current: bool
    display_order: int


class ExperienceListResponse(BaseModel):
    items: list[ExperienceResponse]
    total: int
