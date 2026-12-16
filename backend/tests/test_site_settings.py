import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password
from app.site_settings import router as site_settings_router
from app.site_settings.models import SiteSettings


async def _create_admin_headers(db_session: AsyncSession) -> dict[str, str]:
    admin = Admin(
        email="settings-admin@example.com",
        hashed_password=hash_password("SuperSecretPass123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    token, _ = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


def _settings_payload(**overrides: object) -> dict[str, object]:
    data: dict[str, object] = {
        "full_name": "Murotnen Goyit",
        "professional_title": "Full-Stack Software Engineer",
        "hero_intro": "Building secure backend APIs and resilient cloud systems.",
        "availability_text": "Available for backend roles",
        "hero_metrics": [
            {"value": "6+", "label": "Projects"},
            {"value": "3+", "label": "Years Exp"},
        ],
        "hero_technologies": ["Python", "FastAPI", "PostgreSQL"],
        "about_pillars": [
            {
                "icon": "server",
                "title": "Backend Engineering",
                "description": "Designing reliable async Python APIs.",
            },
            {
                "icon": "shield",
                "title": "Cybersecurity",
                "description": "Hardening applications and analyzing threats.",
            },
        ],
        "bio": "Building fast, reliable backend APIs and modern React web applications.",
        "cv_url": "https://example.com/cv.pdf",
        "email": "rotnen10@gmail.com",
        "location": "Lagos, Nigeria",
        "github_url": "https://github.com/rotneng",
        "linkedin_url": "https://linkedin.com/in/rotneng",
        "twitter_url": "https://x.com/rotneng",
    }
    data.update(overrides)
    return data


async def test_public_settings_handles_missing_gracefully(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/public/settings")
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_configured"] is False
    assert body["full_name"] == ""
    assert body["profile_image"] is None
    assert "jwt_secret_key" not in body
    assert "database_url" not in body


async def test_upsert_settings_enforces_singleton_and_updates_public_cache(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    # Warm public cache before initialization
    assert (await client.get("/api/v1/public/settings")).json()["is_configured"] is False

    # Missing required fields on initial creation -> 400
    incomplete = await client.patch(
        "/api/v1/admin/settings",
        headers=headers,
        json={"full_name": "Only Name"},
    )
    assert incomplete.status_code == 400

    # Create singleton settings via PUT
    created = await client.put(
        "/api/v1/admin/settings",
        headers=headers,
        json=_settings_payload(full_name="<b>Murotnen Goyit</b>"),
    )
    assert created.status_code == 200
    assert created.json()["full_name"] == "Murotnen Goyit"
    assert created.json()["is_configured"] is True

    # Partial update via PATCH updates the same singleton row
    updated = await client.patch(
        "/api/v1/admin/settings",
        headers=headers,
        json={
            "professional_title": "Backend & AI Engineer",
            "hero_intro": "Architecting secure FastAPI microservices.",
            "twitter_url": None,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["professional_title"] == "Backend & AI Engineer"
    assert updated.json()["hero_intro"] == "Architecting secure FastAPI microservices."
    assert updated.json()["twitter_url"] is None

    # Public endpoint reflects updated settings immediately (cache invalidated)
    public_resp = await client.get("/api/v1/public/settings")
    assert public_resp.status_code == 200
    assert public_resp.json()["professional_title"] == "Backend & AI Engineer"
    assert public_resp.json()["is_configured"] is True

    # Confirm strictly ONE row exists in site_settings
    row_count = int((await db_session.execute(select(func.count(SiteSettings.id)))).scalar_one())
    assert row_count == 1


async def test_profile_image_upload_updates_singleton(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)

    async def _fake_upload(_file: object) -> str:
        return "https://res.cloudinary.com/demo/image/upload/v1/profile.webp"

    monkeypatch.setattr(site_settings_router, "upload_profile_image", _fake_upload)

    # Before settings exist: upload still succeeds gracefully with settings=None
    pre_resp = await client.post(
        "/api/v1/admin/settings/profile-image",
        headers=headers,
        files={"file": ("avatar.webp", b"fake-avatar-bytes", "image/webp")},
    )
    assert pre_resp.status_code == 200
    assert pre_resp.json() == {
        "profile_image": "https://res.cloudinary.com/demo/image/upload/v1/profile.webp",
        "settings": None,
    }

    # Initialize settings, then upload again -> updates profile_image in DB
    await client.put("/api/v1/admin/settings", headers=headers, json=_settings_payload())

    post_resp = await client.post(
        "/api/v1/admin/settings/profile-image",
        headers=headers,
        files={"file": ("avatar.webp", b"fake-avatar-bytes", "image/webp")},
    )
    assert post_resp.status_code == 200
    body = post_resp.json()
    assert body["profile_image"] == "https://res.cloudinary.com/demo/image/upload/v1/profile.webp"
    assert body["settings"]["profile_image"] == body["profile_image"]

    # Public settings now return the new profile_image URL
    public_resp = await client.get("/api/v1/public/settings")
    assert public_resp.json()["profile_image"] == body["profile_image"]


async def test_cv_upload_updates_singleton(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)

    async def _fake_cv_upload(_file: object) -> str:
        return "https://res.cloudinary.com/demo/raw/upload/v1/resume.pdf"

    monkeypatch.setattr(site_settings_router, "upload_cv_document", _fake_cv_upload)

    await client.put("/api/v1/admin/settings", headers=headers, json=_settings_payload())

    resp = await client.post(
        "/api/v1/admin/settings/cv",
        headers=headers,
        files={"file": ("resume.pdf", b"%PDF-1.4 fake pdf", "application/pdf")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["cv_url"] == "https://res.cloudinary.com/demo/raw/upload/v1/resume.pdf"
    assert body["settings"]["cv_url"] == body["cv_url"]


async def test_settings_validation_and_auth_protection(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    # Unauthenticated requests to admin endpoints -> 401
    assert (await client.get("/api/v1/admin/settings")).status_code == 401
    assert (await client.put("/api/v1/admin/settings", json=_settings_payload())).status_code == 401
    assert (await client.patch("/api/v1/admin/settings", json={})).status_code == 401
    assert (
        await client.post(
            "/api/v1/admin/settings/profile-image",
            files={"file": ("avatar.webp", b"bytes", "image/webp")},
        )
    ).status_code == 401

    headers = await _create_admin_headers(db_session)

    # Reject dangerous/invalid URLs and invalid email
    bad_url = await client.put(
        "/api/v1/admin/settings",
        headers=headers,
        json=_settings_payload(github_url="javascript:alert(1)"),
    )
    assert bad_url.status_code == 422

    bad_email = await client.put(
        "/api/v1/admin/settings",
        headers=headers,
        json=_settings_payload(email="not-an-email"),
    )
    assert bad_email.status_code == 422
