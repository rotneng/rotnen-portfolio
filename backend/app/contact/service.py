import logging
import math
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.contact.models import ContactMessage
from app.contact.schemas import (
    ContactCreate,
    ContactMessageListResponse,
    ContactMessageResponse,
    ContactPublicResponse,
)
from app.core.email import send_contact_notification
from app.core.exceptions import ServiceError

logger = logging.getLogger(__name__)


async def _load_message_by_id(db: AsyncSession, message_id: UUID) -> ContactMessage:
    result = await db.execute(select(ContactMessage).where(ContactMessage.id == message_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise ServiceError(status_code=404, detail="Contact message not found")
    return record


async def submit_contact_message(
    db: AsyncSession,
    payload: ContactCreate,
) -> ContactPublicResponse:
    record = ContactMessage(
        name=payload.name,
        email=str(payload.email),
        subject=payload.subject,
        message=payload.message,
        is_read=False,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)

    # Email notification is best-effort; delivery errors must never fail or lose the saved message.
    try:
        await send_contact_notification(
            sender_name=record.name,
            sender_email=record.email,
            subject=record.subject,
            message=record.message,
            submitted_at=record.created_at,
        )
    except Exception:
        logger.exception("Unexpected error during contact email notification")

    return ContactPublicResponse(id=record.id, created_at=record.created_at)


async def list_contact_messages(
    db: AsyncSession,
    *,
    is_read: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> ContactMessageListResponse:
    filters = []
    if is_read is not None:
        filters.append(ContactMessage.is_read == is_read)

    total_stmt = select(func.count(ContactMessage.id)).where(*filters)
    total = int((await db.execute(total_stmt)).scalar_one())

    unread_stmt = select(func.count(ContactMessage.id)).where(ContactMessage.is_read.is_(False))
    unread_count = int((await db.execute(unread_stmt)).scalar_one())

    stmt = (
        select(ContactMessage)
        .where(*filters)
        .order_by(ContactMessage.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    records = list((await db.execute(stmt)).scalars().all())
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    return ContactMessageListResponse(
        items=[ContactMessageResponse.model_validate(r) for r in records],
        total=total,
        unread_count=unread_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


async def get_contact_message_by_id(
    db: AsyncSession,
    message_id: UUID,
) -> ContactMessageResponse:
    record = await _load_message_by_id(db, message_id)
    return ContactMessageResponse.model_validate(record)


async def set_contact_message_read(
    db: AsyncSession,
    message_id: UUID,
    is_read: bool,
) -> ContactMessageResponse:
    record = await _load_message_by_id(db, message_id)
    record.is_read = is_read
    await db.commit()
    await db.refresh(record)
    return ContactMessageResponse.model_validate(record)


async def delete_contact_message(db: AsyncSession, message_id: UUID) -> None:
    record = await _load_message_by_id(db, message_id)
    await db.delete(record)
    await db.commit()
