from io import BytesIO
from types import SimpleNamespace

import pytest
from fastapi import UploadFile
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.datastructures import Headers

from app.auth.models import Admin
from app.auth.security import hash_password
from app.contact import service as contact_service
from app.core import cloudinary as cloudinary_service
from app.core.config import Settings
from app.core.exceptions import ServiceError


async def test_openapi_schema_exposes_all_modules(client: AsyncClient) -> None:
    resp = await client.get("/openapi.json")
    assert resp.status_code == 200
    schema = resp.json()
    assert schema["info"]["version"] == "1.0.0"

    paths = schema["paths"]
    expected_paths = (
        "/api/v1/health",
        "/api/v1/auth/login",
        "/api/v1/auth/me",
        "/api/v1/public/projects",
        "/api/v1/admin/projects",
        "/api/v1/public/skills",
        "/api/v1/admin/skills",
        "/api/v1/public/experience",
        "/api/v1/admin/experience",
        "/api/v1/public/education",
        "/api/v1/admin/education",
        "/api/v1/public/contact",
        "/api/v1/admin/contact",
        "/api/v1/public/settings",
        "/api/v1/admin/settings",
    )
    for path in expected_paths:
        assert path in paths


async def test_cloudinary_rejects_spoofed_magic_bytes(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_settings = SimpleNamespace(
        cloudinary_cloud_name="demo",
        cloudinary_api_key="key",
        cloudinary_api_secret="secret",
        cloudinary_upload_folder="portfolio/projects",
    )
    monkeypatch.setattr(cloudinary_service, "get_settings", lambda: fake_settings)

    spoofed = UploadFile(
        file=BytesIO(b"<html><script>alert(1)</script></html>"),
        filename="fake.png",
        headers=Headers({"content-type": "image/png"}),
    )
    with pytest.raises(ServiceError) as exc_info:
        await cloudinary_service.upload_image(spoofed)

    assert exc_info.value.status_code == 400
    assert "do not match" in exc_info.value.detail


async def test_end_to_end_portfolio_flow(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _noop_notify(**_kwargs: object) -> bool:
        return True

    monkeypatch.setattr(contact_service, "send_contact_notification", _noop_notify)

    # 1. Seed admin and authenticate
    admin = Admin(
        email="portfolio-owner@example.com",
        hashed_password=hash_password("StrongTestPassword123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()

    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "portfolio-owner@example.com", "password": "StrongTestPassword123!"},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # 2. Populate site settings, skill, published project, experience, and education
    assert (
        await client.put(
            "/api/v1/admin/settings",
            headers=headers,
            json={
                "full_name": "Jane Doe",
                "professional_title": "Backend Engineer",
                "bio": "Building resilient async APIs.",
                "email": "jane@example.com",
            },
        )
    ).status_code == 200

    skill = (
        await client.post(
            "/api/v1/admin/skills",
            headers=headers,
            json={"name": "Python", "category": "Backend", "display_order": 0},
        )
    ).json()

    project = (
        await client.post(
            "/api/v1/admin/projects",
            headers=headers,
            json={
                "title": "Cloud Telemetry",
                "short_description": "Real-time metrics pipeline.",
                "description": "High-throughput telemetry ingestion built on FastAPI.",
                "featured_image": "https://res.cloudinary.com/demo/image/upload/v1/telemetry.png",
                "is_published": True,
                "is_featured": True,
                "skill_ids": [skill["id"]],
            },
        )
    ).json()

    assert (
        await client.post(
            "/api/v1/admin/experience",
            headers=headers,
            json={
                "company": "CloudScale",
                "position": "Staff Engineer",
                "employment_type": "full_time",
                "description": "Architected multi-region services.",
                "start_date": "2024-01-01",
                "is_current": True,
            },
        )
    ).status_code == 201

    assert (
        await client.post(
            "/api/v1/admin/education",
            headers=headers,
            json={
                "institution": "Tech University",
                "qualification": "B.Sc.",
                "field_of_study": "Computer Science",
                "start_date": "2019-09-01",
                "end_date": "2023-06-01",
            },
        )
    ).status_code == 201

    # 3. Public visitor reads all public portfolio resources without auth
    assert (await client.get("/api/v1/public/settings")).json()["full_name"] == "Jane Doe"
    assert (await client.get("/api/v1/public/skills")).json()["total"] == 1
    assert (await client.get("/api/v1/public/projects")).json()["total"] == 1
    assert (
        await client.get(f"/api/v1/public/projects/{project['slug']}")
    ).json()["skills"][0]["name"] == "Python"
    assert (await client.get("/api/v1/public/experience")).json()["total"] == 1
    assert (await client.get("/api/v1/public/education")).json()["total"] == 1

    # 4. Visitor submits contact message; admin reads & marks it read
    submitted = await client.post(
        "/api/v1/public/contact",
        json={
            "name": "Recruiter",
            "email": "recruiter@company.com",
            "subject": "Role Opportunity",
            "message": "We would love to interview you for a Senior Backend role.",
        },
    )
    assert submitted.status_code == 201
    msg_id = submitted.json()["id"]

    inbox = await client.get("/api/v1/admin/contact", headers=headers)
    assert inbox.status_code == 200
    assert inbox.json()["unread_count"] == 1
    assert inbox.json()["items"][0]["id"] == msg_id


def test_production_settings_force_debug_off_and_parse_cors() -> None:
    prod_settings = Settings(
        _env_file=None,
        app_env="production",
        debug=True,
        database_url="postgresql://user:pass@host/db?sslmode=require",
        jwt_secret_key="a" * 32,
        cors_origins="https://rot-nen.vercel.app/, http://localhost:5173/",
    )
    assert prod_settings.is_production is True
    assert prod_settings.debug is False
    assert prod_settings.cors_origins == ["https://rot-nen.vercel.app", "http://localhost:5173"]

    json_cors = Settings(
        _env_file=None,
        app_env="production",
        database_url="postgresql://user:pass@host/db?sslmode=require",
        jwt_secret_key="a" * 32,
        cors_origins='["https://rot-nen.vercel.app/"]',
    )
    assert json_cors.cors_origins == ["https://rot-nen.vercel.app"]
