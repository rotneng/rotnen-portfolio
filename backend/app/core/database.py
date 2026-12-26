import os
import ssl
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


def utcnow() -> datetime:
    return datetime.now(UTC)


def prepare_async_database_url(database_url: str) -> tuple[str, dict[str, Any]]:
    """Normalize PostgreSQL URLs (including Neon pooler URLs) for SQLAlchemy + asyncpg."""
    normalized = database_url.strip()
    if normalized.startswith("postgres://"):
        normalized = normalized.replace("postgres://", "postgresql+asyncpg://", 1)
    elif normalized.startswith("postgresql://"):
        normalized = normalized.replace("postgresql://", "postgresql+asyncpg://", 1)

    if not normalized.startswith("postgresql+asyncpg://"):
        return normalized, {}

    parts = urlsplit(normalized)
    query_params = dict(parse_qsl(parts.query, keep_blank_values=True))

    connect_args: dict[str, Any] = {"statement_cache_size": 0}

    sslmode = query_params.pop("sslmode", None)
    query_params.pop("channel_binding", None)

    if sslmode and sslmode.lower() != "disable":
        connect_args["ssl"] = ssl.create_default_context()

    cleaned_url = urlunsplit(
        (
            parts.scheme,
            parts.netloc,
            parts.path,
            urlencode(query_params),
            parts.fragment,
        )
    )
    return cleaned_url, connect_args


class Base(DeclarativeBase):
    pass


settings = get_settings()
_async_url, _connect_args = prepare_async_database_url(settings.database_url)
_is_serverless = os.getenv("VERCEL") == "1"

_engine_kwargs: dict[str, Any] = {
    "echo": settings.debug,
}
if _async_url.startswith("postgresql+asyncpg://"):
    _engine_kwargs["connect_args"] = _connect_args
    if _is_serverless:
        # Serverless Fluid Compute + Neon pooler: avoid stale cross-loop pooled connections
        _engine_kwargs["poolclass"] = NullPool
    else:
        _engine_kwargs["pool_pre_ping"] = True
        _engine_kwargs["pool_size"] = settings.db_pool_size
        _engine_kwargs["max_overflow"] = settings.db_max_overflow
else:
    _engine_kwargs["pool_pre_ping"] = True

engine = create_async_engine(_async_url, **_engine_kwargs)

SessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_db() -> AsyncGenerator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
