from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request, status

from app.contact import service
from app.contact.schemas import (
    ContactCreate,
    ContactMessageListResponse,
    ContactMessageResponse,
    ContactPublicResponse,
    ContactReadUpdate,
)
from app.core.config import get_settings
from app.core.dependencies import CurrentAdmin, Database
from app.core.rate_limit import limiter

settings = get_settings()

public_router = APIRouter(prefix="/public/contact", tags=["public contact"])
admin_router = APIRouter(prefix="/admin/contact", tags=["admin contact"])


@public_router.post(
    "",
    response_model=ContactPublicResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit(settings.contact_rate_limit)
async def submit_contact(
    request: Request,
    payload: ContactCreate,
    db: Database,
) -> ContactPublicResponse:
    return await service.submit_contact_message(db, payload)


@admin_router.get("", response_model=ContactMessageListResponse)
async def list_contact_messages(
    db: Database,
    _admin: CurrentAdmin,
    is_read: Annotated[bool | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ContactMessageListResponse:
    return await service.list_contact_messages(
        db,
        is_read=is_read,
        page=page,
        page_size=page_size,
    )


@admin_router.get("/{message_id}", response_model=ContactMessageResponse)
async def get_contact_message(
    message_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> ContactMessageResponse:
    return await service.get_contact_message_by_id(db, message_id)


@admin_router.patch("/{message_id}/read", response_model=ContactMessageResponse)
async def update_contact_message_read_status(
    message_id: UUID,
    payload: ContactReadUpdate,
    db: Database,
    _admin: CurrentAdmin,
) -> ContactMessageResponse:
    return await service.set_contact_message_read(db, message_id, payload.is_read)


@admin_router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_contact_message(
    message_id: UUID,
    db: Database,
    _admin: CurrentAdmin,
) -> None:
    await service.delete_contact_message(db, message_id)
