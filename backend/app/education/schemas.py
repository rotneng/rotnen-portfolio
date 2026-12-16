import re
from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _sanitize_plain_text(value: str) -> str:
    return _HTML_TAG_RE.sub("", value).strip()


class EducationCreate(BaseModel):
    institution: str = Field(min_length=1, max_length=200)
    qualification: str = Field(min_length=1, max_length=200)
    field_of_study: str = Field(min_length=1, max_length=200)
    start_date: date | None = None
    end_date: date | None = None
    description: str | None = None

    @field_validator("institution", "qualification", "field_of_study", mode="before")
    @classmethod
    def clean_required_text(cls, value: str) -> str:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @model_validator(mode="after")
    def validate_dates(self) -> "EducationCreate":
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date cannot be earlier than start_date")
        return self


class EducationUpdate(BaseModel):
    institution: str | None = Field(default=None, min_length=1, max_length=200)
    qualification: str | None = Field(default=None, min_length=1, max_length=200)
    field_of_study: str | None = Field(default=None, min_length=1, max_length=200)
    start_date: date | None = None
    end_date: date | None = None
    description: str | None = None

    @field_validator("institution", "qualification", "field_of_study", mode="before")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return _sanitize_plain_text(value)
        return value

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @model_validator(mode="after")
    def validate_dates(self) -> "EducationUpdate":
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date cannot be earlier than start_date")
        return self


class EducationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    institution: str
    qualification: str
    field_of_study: str
    start_date: date | None
    end_date: date | None
    description: str | None


class EducationListResponse(BaseModel):
    items: list[EducationResponse]
    total: int
