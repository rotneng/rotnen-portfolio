import os
from collections.abc import AsyncGenerator

# Isolate tests from production .env credentials before importing application modules.
os.environ["APP_ENV"] = "test"
os.environ["DEBUG"] = "false"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-only-jwt-secret-key-at-least-32-chars-long"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["JWT_ACCESS_TOKEN_EXPIRE_MINUTES"] = "60"
os.environ["CLOUDINARY_CLOUD_NAME"] = ""
os.environ["CLOUDINARY_API_KEY"] = ""
os.environ["CLOUDINARY_API_SECRET"] = ""
os.environ["WAZOBIA_MAIL_SENDING_API_KEY"] = ""
os.environ["SMTP_HOST"] = ""
os.environ["CONTACT_NOTIFICATION_EMAIL"] = "test-owner@example.com"
os.environ["MAIL_FROM_EMAIL"] = "noreply@example.com"

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.models import Admin  # noqa: F401
from app.contact.models import ContactMessage  # noqa: F401
from app.core.database import Base, get_db
from app.core.rate_limit import limiter
from app.education.models import Education  # noqa: F401
from app.education.service import invalidate_education_cache
from app.experience.models import Experience  # noqa: F401
from app.experience.service import invalidate_experience_cache
from app.main import create_app
from app.projects.models import Project  # noqa: F401
from app.projects.service import invalidate_projects_cache
from app.site_settings.models import SiteSettings  # noqa: F401
from app.site_settings.service import invalidate_site_settings_cache
from app.skills.models import Skill  # noqa: F401
from app.skills.service import invalidate_skills_cache


@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )
    async with session_factory() as session:
        yield session

    await engine.dispose()


@pytest.fixture
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient]:
    limiter._storage.reset()
    invalidate_projects_cache()
    invalidate_skills_cache()
    invalidate_experience_cache()
    invalidate_education_cache()
    invalidate_site_settings_cache()
    app = create_app()

    async def _override_get_db() -> AsyncGenerator[AsyncSession]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as async_client:
        yield async_client

    app.dependency_overrides.clear()
    invalidate_projects_cache()
    invalidate_skills_cache()
    invalidate_experience_cache()
    invalidate_education_cache()
    invalidate_site_settings_cache()
