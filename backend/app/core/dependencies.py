from typing import Annotated
from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import decode_access_token
from app.auth.service import get_admin_by_id
from app.core.database import get_db
from app.core.exceptions import ServiceError

Database = Annotated[AsyncSession, Depends(get_db)]

_bearer_scheme = HTTPBearer(auto_error=False)
BearerCredentials = Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)]


async def get_current_admin(
    credentials: BearerCredentials,
    db: Database,
) -> Admin:
    auth_error = ServiceError(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise ServiceError(
            status_code=401,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)

    try:
        admin_id = UUID(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise auth_error from exc

    admin = await get_admin_by_id(db, admin_id)
    if admin is None:
        raise auth_error

    if not admin.is_active:
        raise ServiceError(status_code=403, detail="Admin account is inactive")

    return admin


CurrentAdmin = Annotated[Admin, Depends(get_current_admin)]
