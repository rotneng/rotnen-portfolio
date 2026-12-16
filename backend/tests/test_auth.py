from datetime import timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password
from app.auth.service import create_initial_admin


async def _seed_admin(
    db_session: AsyncSession,
    email: str = "admin@example.com",
    password: str = "SuperSecretPass123!",
    is_active: bool = True,
) -> Admin:
    admin = Admin(
        email=email,
        hashed_password=hash_password(password),
        is_active=is_active,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    return admin


async def test_login_success_and_argon2_hash(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    admin = await _seed_admin(db_session)
    assert admin.hashed_password.startswith("$argon2")

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "ADMIN@example.com", "password": "SuperSecretPass123!"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20
    assert body["expires_in"] > 0
    assert body["admin"]["id"] == str(admin.id)
    assert body["admin"]["email"] == "admin@example.com"
    assert "hashed_password" not in body["admin"]


async def test_login_incorrect_password(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    await _seed_admin(db_session)

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "WrongPassword123!"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


async def test_login_unknown_email_uses_generic_error(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPassword123!"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


async def test_login_inactive_admin_rejected(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    await _seed_admin(db_session, is_active=False)

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "SuperSecretPass123!"},
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "Admin account is inactive"


async def test_auth_me_with_valid_token(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    admin = await _seed_admin(db_session)
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "SuperSecretPass123!"},
    )
    token = login_resp.json()["access_token"]

    me_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_resp.status_code == 200
    body = me_resp.json()
    assert body["id"] == str(admin.id)
    assert body["email"] == "admin@example.com"
    assert body["is_active"] is True
    assert "hashed_password" not in body


async def test_auth_me_without_token(client: AsyncClient) -> None:
    response = await client.get("/api/v1/auth/me")
    assert response.status_code == 401
    assert response.json()["detail"] == "Not authenticated"


async def test_auth_me_with_invalid_token(client: AsyncClient) -> None:
    response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-jwt-token"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


async def test_auth_me_with_expired_token(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    admin = await _seed_admin(db_session)
    expired_token, _ = create_access_token(
        subject=str(admin.id),
        expires_delta=timedelta(seconds=-10),
    )

    response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


async def test_auth_me_rejects_deactivated_admin(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    admin = await _seed_admin(db_session, is_active=True)
    token, _ = create_access_token(subject=str(admin.id))

    admin.is_active = False
    await db_session.commit()

    response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "Admin account is inactive"


async def test_login_rate_limiting(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    await _seed_admin(db_session)
    statuses: list[int] = []
    for _ in range(6):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "admin@example.com", "password": "WrongPassword123!"},
        )
        statuses.append(resp.status_code)

    assert statuses[:5] == [401, 401, 401, 401, 401]
    assert statuses[5] == 429


async def test_create_initial_admin_is_idempotent(db_session: AsyncSession) -> None:
    first, created_first = await create_initial_admin(
        db_session,
        email="owner@example.com",
        password="StrongInitialPassword123!",
    )
    second, created_second = await create_initial_admin(
        db_session,
        email="OWNER@example.com",
        password="StrongInitialPassword123!",
    )
    assert created_first is True
    assert created_second is False
    assert first.id == second.id
