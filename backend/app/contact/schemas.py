import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_HEADER_BREAK_RE = re.compile(r"[\r\n]+")


def _sanitize_single_line(value: str) -> str:
    cleaned = _HTML_TAG_RE.sub("", value)
    cleaned = _HEADER_BREAK_RE.sub(" ", cleaned)
    return cleaned.strip()


def _sanitize_message(value: str) -> str:
    cleaned = _HTML_TAG_RE.sub("", value)
    return cleaned.strip()


class ContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    subject: str = Field(min_length=3, max_length=255)
    message: str = Field(min_length=10, max_length=5000)

    @field_validator("name", "subject", mode="before")
    @classmethod
    def clean_single_line_fields(cls, value: str) -> str:
        if isinstance(value, str):
            return _sanitize_single_line(value)
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("message", mode="before")
    @classmethod
    def clean_message(cls, value: str) -> str:
        if isinstance(value, str):
            return _sanitize_message(value)
        return value


class ContactPublicResponse(BaseModel):
    id: UUID
    detail: str = "Message received successfully"
    created_at: datetime


class ContactReadUpdate(BaseModel):
    is_read: bool


class ContactMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: EmailStr
    subject: str
    message: str
    is_read: bool
    created_at: datetime


class ContactMessageListResponse(BaseModel):
    items: list[ContactMessageResponse]
    total: int
    unread_count: int
    page: int
    page_size: int
    total_pages: int
