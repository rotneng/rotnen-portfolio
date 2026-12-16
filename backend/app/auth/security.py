from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from jwt import InvalidTokenError

from app.core.config import get_settings
from app.core.exceptions import ServiceError

_password_hasher = PasswordHasher()
# Precomputed dummy hash used to mitigate timing-based account enumeration.
_DUMMY_HASH = _password_hasher.hash("dummy-password-for-timing-mitigation")


def hash_password(plain_password: str) -> str:
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return _password_hasher.verify(hashed_password, plain_password)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def verify_dummy_password(plain_password: str) -> None:
    verify_password(plain_password, _DUMMY_HASH)


def needs_rehash(hashed_password: str) -> bool:
    return _password_hasher.check_needs_rehash(hashed_password)


def create_access_token(
    subject: str,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    settings = get_settings()
    now = datetime.now(UTC)
    delta = expires_delta or timedelta(minutes=settings.jwt_access_token_expire_minutes)
    expire = now + delta

    payload: dict[str, Any] = {
        "sub": subject,
        "type": "access",
        "iat": now,
        "exp": expire,
    }
    token = jwt.encode(
        payload,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return token, max(int(delta.total_seconds()), 0)


def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    auth_error = ServiceError(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp", "iat"]},
        )
    except InvalidTokenError as exc:
        raise auth_error from exc

    if payload.get("type") != "access" or not isinstance(payload.get("sub"), str):
        raise auth_error

    return payload
