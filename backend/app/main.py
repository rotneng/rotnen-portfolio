from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.auth.router import router as auth_router
from app.contact.router import admin_router as contact_admin_router
from app.contact.router import public_router as contact_public_router
from app.core.config import get_settings
from app.core.database import engine
from app.core.exceptions import ServiceError
from app.core.rate_limit import limiter
from app.education.router import admin_router as education_admin_router
from app.education.router import public_router as education_public_router
from app.experience.router import admin_router as experience_admin_router
from app.experience.router import public_router as experience_public_router
from app.projects.router import admin_router as projects_admin_router
from app.projects.router import public_router as projects_public_router
from app.site_settings.router import admin_router as site_settings_admin_router
from app.site_settings.router import public_router as site_settings_public_router
from app.skills.router import admin_router as skills_admin_router
from app.skills.router import public_router as skills_public_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        debug=settings.debug,
        lifespan=lifespan,
    )

    # Rate limiting
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    app.add_middleware(SlowAPIMiddleware)

    # Compression & CORS
    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(ServiceError)
    async def service_error_handler(_request: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
            headers=exc.headers,
        )

    api_v1 = APIRouter(prefix="/api/v1")

    @api_v1.get("/health", tags=["health"])
    @limiter.exempt
    async def health_check() -> dict[str, str]:
        return {"status": "ok", "env": settings.app_env}

    api_v1.include_router(auth_router)
    api_v1.include_router(projects_public_router)
    api_v1.include_router(projects_admin_router)
    api_v1.include_router(skills_public_router)
    api_v1.include_router(skills_admin_router)
    api_v1.include_router(experience_public_router)
    api_v1.include_router(experience_admin_router)
    api_v1.include_router(education_public_router)
    api_v1.include_router(education_admin_router)
    api_v1.include_router(contact_public_router)
    api_v1.include_router(contact_admin_router)
    api_v1.include_router(site_settings_public_router)
    api_v1.include_router(site_settings_admin_router)

    app.include_router(api_v1)

    return app


app = create_app()
