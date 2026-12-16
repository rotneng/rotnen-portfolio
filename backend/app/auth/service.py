from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.schemas import AdminResponse, LoginRequest, TokenResponse
from app.auth.security import (
    create_access_token,
    hash_password,
    needs_rehash,
    verify_dummy_password,
    verify_password,
)
from app.core.exceptions import ServiceError


async def get_admin_by_id(db: AsyncSession, admin_id: UUID) -> Admin | None:
    result = await db.execute(select(Admin).where(Admin.id == admin_id))
    return result.scalar_one_or_none()


async def authenticate_admin(db: AsyncSession, payload: LoginRequest) -> TokenResponse:
    invalid_credentials = ServiceError(
        status_code=401,
        detail="Invalid email or password",
        headers={"WWW-Authenticate": "Bearer"},
    )

    result = await db.execute(select(Admin).where(Admin.email == str(payload.email)))
    admin = result.scalar_one_or_none()

    if admin is None:
        verify_dummy_password(payload.password)
        raise invalid_credentials

    if not verify_password(payload.password, admin.hashed_password):
        raise invalid_credentials

    if not admin.is_active:
        raise ServiceError(status_code=403, detail="Admin account is inactive")

    if needs_rehash(admin.hashed_password):
        admin.hashed_password = hash_password(payload.password)
        await db.commit()
        await db.refresh(admin)

    access_token, expires_in = create_access_token(subject=str(admin.id))
    return TokenResponse(
        access_token=access_token,
        expires_in=expires_in,
        admin=AdminResponse.model_validate(admin),
    )


async def create_initial_admin(
    db: AsyncSession,
    email: str,
    password: str,
) -> tuple[Admin, bool]:
    normalized_email = email.strip().lower()
    if len(password) < 8:
        raise ValueError("Initial admin password must be at least 8 characters long.")

    result = await db.execute(select(Admin).where(Admin.email == normalized_email))
    existing = result.scalar_one_or_none()
    if existing is not None:
        return existing, False

    admin = Admin(
        email=normalized_email,
        hashed_password=hash_password(password),
        is_active=True,
    )
    db.add(admin)
    await db.commit()
    await db.refresh(admin)
    return admin, True
