from fastapi import APIRouter, Request

from app.auth.schemas import AdminResponse, LoginRequest, TokenResponse
from app.auth.service import authenticate_admin
from app.core.config import get_settings
from app.core.dependencies import CurrentAdmin, Database
from app.core.rate_limit import limiter

settings = get_settings()

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
@limiter.limit(settings.auth_rate_limit)
async def login(
    request: Request,
    payload: LoginRequest,
    db: Database,
) -> TokenResponse:
    return await authenticate_admin(db, payload)


@router.get("/me", response_model=AdminResponse)
async def read_current_admin(current_admin: CurrentAdmin) -> AdminResponse:
    return AdminResponse.model_validate(current_admin)
