from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password
from app.skills import router as skills_router


async def _create_admin_headers(db_session: AsyncSession) -> dict[str, str]:
    admin = Admin(
        email="skills-admin@example.com",
        hashed_password=hash_password("SuperSecretPass123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    token, _ = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


async def test_create_skill_and_duplicate_handling(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    created = await client.post(
        "/api/v1/admin/skills",
        headers=headers,
        json={
            "name": " <b>FastAPI</b> ",
            "category": "Backend",
            "icon": "si-fastapi",
            "display_order": 1,
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["name"] == "FastAPI"
    assert body["category"] == "Backend"
    assert body["icon"] == "si-fastapi"
    assert body["display_order"] == 1

    # Case-insensitive duplicate in same category -> 409
    dup = await client.post(
        "/api/v1/admin/skills",
        headers=headers,
        json={"name": "fastapi", "category": "backend", "display_order": 2},
    )
    assert dup.status_code == 409

    # Same name in a different category is allowed
    diff_cat = await client.post(
        "/api/v1/admin/skills",
        headers=headers,
        json={"name": "FastAPI", "category": "APIs", "display_order": 0},
    )
    assert diff_cat.status_code == 201

    # Dangerous icon scheme rejected
    bad_icon = await client.post(
        "/api/v1/admin/skills",
        headers=headers,
        json={"name": "XSS", "category": "Security", "icon": "javascript:alert(1)"},
    )
    assert bad_icon.status_code == 422


async def test_public_skill_listing_ordering_and_category_filter(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    skills_data = [
        {"name": "PostgreSQL", "category": "Database", "display_order": 2},
        {"name": "FastAPI", "category": "Backend", "icon": "fastapi", "display_order": 1},
        {"name": "Python", "category": "Backend", "icon": "python", "display_order": 0},
    ]
    created_ids: list[str] = []
    for item in skills_data:
        resp = await client.post("/api/v1/admin/skills", headers=headers, json=item)
        assert resp.status_code == 201
        created_ids.append(resp.json()["id"])

    # Public list returns all ordered by display_order ASC, name ASC and grouped by category
    public_all = await client.get("/api/v1/public/skills")
    assert public_all.status_code == 200
    body = public_all.json()
    assert body["total"] == 3
    assert [s["name"] for s in body["items"]] == ["Python", "FastAPI", "PostgreSQL"]
    assert [g["category"] for g in body["categories"]] == ["Backend", "Database"]
    assert [s["name"] for s in body["categories"][0]["skills"]] == ["Python", "FastAPI"]

    # Filter by category (case-insensitive)
    filtered = await client.get("/api/v1/public/skills?category=backend")
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 2
    assert [s["name"] for s in filtered.json()["items"]] == ["Python", "FastAPI"]

    # Retrieve individual skill publicly
    single = await client.get(f"/api/v1/public/skills/{created_ids[1]}")
    assert single.status_code == 200
    assert single.json()["name"] == "FastAPI"


async def test_update_order_and_delete_skill_preserves_associated_projects(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    s1 = (
        await client.post(
            "/api/v1/admin/skills",
            headers=headers,
            json={"name": "React", "category": "Frontend", "icon": "react", "display_order": 5},
        )
    ).json()
    s2 = (
        await client.post(
            "/api/v1/admin/skills",
            headers=headers,
            json={"name": "TypeScript", "category": "Frontend", "display_order": 1},
        )
    ).json()

    # Associate both skills with a published project
    project_resp = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json={
            "title": "Developer Portfolio",
            "short_description": "Personal portfolio app with FastAPI and React.",
            "description": "Full-stack developer portfolio with async PostgreSQL backend.",
            "featured_image": "https://res.cloudinary.com/demo/image/upload/v1/site.png",
            "is_published": True,
            "skill_ids": [s1["id"], s2["id"]],
        },
    )
    assert project_resp.status_code == 201
    slug = project_resp.json()["slug"]

    # Warm public project cache
    before_project = await client.get(f"/api/v1/public/projects/{slug}")
    assert before_project.status_code == 200
    assert {s["name"] for s in before_project.json()["skills"]} == {"React", "TypeScript"}

    # Update skill details & order
    updated = await client.patch(
        f"/api/v1/admin/skills/{s1['id']}",
        headers=headers,
        json={"name": "React 19", "icon": None},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "React 19"
    assert updated.json()["icon"] is None

    ordered = await client.patch(
        f"/api/v1/admin/skills/{s1['id']}/order",
        headers=headers,
        json={"display_order": 0},
    )
    assert ordered.status_code == 200
    assert ordered.json()["display_order"] == 0

    # Duplicate collision on update -> 409
    conflict = await client.patch(
        f"/api/v1/admin/skills/{s1['id']}",
        headers=headers,
        json={"name": "typescript"},
    )
    assert conflict.status_code == 409

    # Deleting skill s1 must NOT delete the associated project
    deleted = await client.delete(f"/api/v1/admin/skills/{s1['id']}", headers=headers)
    assert deleted.status_code == 204
    assert (await client.get(f"/api/v1/public/skills/{s1['id']}")).status_code == 404

    # Project still exists and now only has TypeScript (public cache invalidated)
    after_project = await client.get(f"/api/v1/public/projects/{slug}")
    assert after_project.status_code == 200
    assert [s["name"] for s in after_project.json()["skills"]] == ["TypeScript"]


async def test_admin_skill_endpoints_require_authentication(client: AsyncClient) -> None:
    fake_id = str(uuid4())
    assert (await client.get("/api/v1/admin/skills")).status_code == 401
    assert (
        await client.post(
            "/api/v1/admin/skills",
            json={"name": "Docker", "category": "DevOps"},
        )
    ).status_code == 401
    assert (await client.patch(f"/api/v1/admin/skills/{fake_id}", json={})).status_code == 401
    assert (
        await client.patch(
            f"/api/v1/admin/skills/{fake_id}/order",
            json={"display_order": 1},
        )
    ).status_code == 401
    assert (await client.delete(f"/api/v1/admin/skills/{fake_id}")).status_code == 401


async def test_upload_skill_icon_endpoint(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)

    async def _fake_icon_upload(_file: object) -> str:
        return "https://res.cloudinary.com/demo/image/upload/v1/python.png"

    monkeypatch.setattr(skills_router, "upload_skill_icon", _fake_icon_upload)

    unauth = await client.post(
        "/api/v1/admin/skills/upload-icon",
        files={"file": ("python.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert unauth.status_code == 401

    resp = await client.post(
        "/api/v1/admin/skills/upload-icon",
        headers=headers,
        files={"file": ("python.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert resp.status_code == 201
    assert resp.json() == {"url": "https://res.cloudinary.com/demo/image/upload/v1/python.png"}
