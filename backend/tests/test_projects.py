from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password
from app.projects import router as projects_router
from app.skills.models import Skill


async def _create_admin_headers(db_session: AsyncSession) -> dict[str, str]:
    admin = Admin(
        email="owner@example.com",
        hashed_password=hash_password("SuperSecretPass123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    token, _ = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


async def _create_skills(db_session: AsyncSession) -> list[Skill]:
    skills = [
        Skill(name="FastAPI", category="Backend", icon="fastapi", display_order=1),
        Skill(name="PostgreSQL", category="Database", icon="postgres", display_order=2),
        Skill(name="React", category="Frontend", icon="react", display_order=3),
    ]
    db_session.add_all(skills)
    await db_session.commit()
    for skill in skills:
        await db_session.refresh(skill)
    return skills


def _project_payload(**overrides: object) -> dict[str, object]:
    data: dict[str, object] = {
        "title": "Portfolio Platform",
        "short_description": "Full-stack developer portfolio built with FastAPI and React.",
        "description": "A production-ready developer portfolio with async PostgreSQL backend.",
        "featured_image": "https://res.cloudinary.com/demo/image/upload/v1/portfolio.png",
        "live_url": "https://portfolio.example.com",
        "github_url": "https://github.com/example/portfolio",
        "is_featured": False,
        "is_published": False,
        "display_order": 1,
        "skill_ids": [],
    }
    data.update(overrides)
    return data


async def test_create_project_auto_slug_and_skills(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)
    skills = await _create_skills(db_session)

    response = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(
            title="  <b>My Awesome SaaS!</b>  ",
            skill_ids=[str(skills[0].id), str(skills[1].id)],
        ),
    )
    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "My Awesome SaaS!"
    assert body["slug"] == "my-awesome-saas"
    assert body["is_published"] is False
    assert {s["name"] for s in body["skills"]} == {"FastAPI", "PostgreSQL"}


async def test_duplicate_title_auto_slug_and_duplicate_explicit_slug(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    first = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(title="Analytics Engine"),
    )
    assert first.status_code == 201
    assert first.json()["slug"] == "analytics-engine"

    second = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(title="Analytics Engine"),
    )
    assert second.status_code == 201
    assert second.json()["slug"] == "analytics-engine-2"

    conflict = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(title="Other Title", slug="analytics-engine"),
    )
    assert conflict.status_code == 409
    assert "slug" in conflict.json()["detail"].lower()


async def test_create_project_rejects_invalid_urls_and_unknown_skills(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    bad_url = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(live_url="javascript:alert(1)"),
    )
    assert bad_url.status_code == 422

    bad_skill = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(skill_ids=[str(uuid4())]),
    )
    assert bad_skill.status_code == 400


async def test_public_never_exposes_unpublished_and_admin_lists_all(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)
    skills = await _create_skills(db_session)

    draft_resp = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(
            title="Secret Draft",
            is_published=False,
            is_featured=True,
            display_order=0,
        ),
    )
    assert draft_resp.status_code == 201
    draft_slug = draft_resp.json()["slug"]

    pub_resp = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(
            title="Public Showcase",
            is_published=True,
            is_featured=True,
            display_order=1,
            skill_ids=[str(skills[0].id)],
        ),
    )
    assert pub_resp.status_code == 201
    pub_slug = pub_resp.json()["slug"]

    # Admin sees both projects
    admin_list = await client.get("/api/v1/admin/projects", headers=headers)
    assert admin_list.status_code == 200
    assert admin_list.json()["total"] == 2

    # Admin can fetch unpublished by slug
    admin_draft = await client.get(f"/api/v1/admin/projects/slug/{draft_slug}", headers=headers)
    assert admin_draft.status_code == 200
    assert admin_draft.json()["is_published"] is False

    # Public list ONLY returns published projects
    public_list = await client.get("/api/v1/public/projects")
    assert public_list.status_code == 200
    public_body = public_list.json()
    assert public_body["total"] == 1
    assert public_body["items"][0]["slug"] == pub_slug
    assert "is_published" not in public_body["items"][0]

    # Public slug endpoint returns 404 for unpublished, 200 for published
    public_draft = await client.get(f"/api/v1/public/projects/{draft_slug}")
    assert public_draft.status_code == 404

    public_live = await client.get(f"/api/v1/public/projects/{pub_slug}")
    assert public_live.status_code == 200
    assert public_live.json()["title"] == "Public Showcase"

    # Public skill filter works
    filtered = await client.get(f"/api/v1/public/projects?skill_id={skills[0].id}")
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1

    filtered_empty = await client.get(f"/api/v1/public/projects?skill_id={skills[2].id}")
    assert filtered_empty.status_code == 200
    assert filtered_empty.json()["total"] == 0


async def test_publish_unpublish_feature_order_update_and_delete(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)
    skills = await _create_skills(db_session)

    created = await client.post(
        "/api/v1/admin/projects",
        headers=headers,
        json=_project_payload(title="Workflow Automation", is_published=False, display_order=5),
    )
    assert created.status_code == 201
    project_id = created.json()["id"]
    slug = created.json()["slug"]

    # Initially hidden from public
    assert (await client.get(f"/api/v1/public/projects/{slug}")).status_code == 404

    # Publish -> immediately visible to public (cache invalidated)
    pub = await client.patch(
        f"/api/v1/admin/projects/{project_id}/publish",
        headers=headers,
        json={"is_published": True},
    )
    assert pub.status_code == 200
    assert pub.json()["is_published"] is True
    assert (await client.get(f"/api/v1/public/projects/{slug}")).status_code == 200

    # Unpublish -> immediately hidden again
    unpub = await client.patch(
        f"/api/v1/admin/projects/{project_id}/publish",
        headers=headers,
        json={"is_published": False},
    )
    assert unpub.status_code == 200
    assert unpub.json()["is_published"] is False
    assert (await client.get(f"/api/v1/public/projects/{slug}")).status_code == 404

    # Feature & reorder
    feat = await client.patch(
        f"/api/v1/admin/projects/{project_id}/feature",
        headers=headers,
        json={"is_featured": True},
    )
    assert feat.status_code == 200
    assert feat.json()["is_featured"] is True

    order = await client.patch(
        f"/api/v1/admin/projects/{project_id}/order",
        headers=headers,
        json={"display_order": 0},
    )
    assert order.status_code == 200
    assert order.json()["display_order"] == 0

    # Partial update including skill association replacement
    updated = await client.patch(
        f"/api/v1/admin/projects/{project_id}",
        headers=headers,
        json={
            "title": "Workflow Automation v2",
            "live_url": None,
            "skill_ids": [str(skills[2].id)],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Workflow Automation v2"
    assert updated.json()["live_url"] is None
    assert [s["name"] for s in updated.json()["skills"]] == ["React"]

    # Delete project
    deleted = await client.delete(f"/api/v1/admin/projects/{project_id}", headers=headers)
    assert deleted.status_code == 204

    missing = await client.get(f"/api/v1/admin/projects/{project_id}", headers=headers)
    assert missing.status_code == 404


async def test_admin_project_endpoints_require_authentication(client: AsyncClient) -> None:
    fake_id = str(uuid4())
    assert (await client.get("/api/v1/admin/projects")).status_code == 401
    assert (await client.post("/api/v1/admin/projects", json=_project_payload())).status_code == 401
    assert (await client.patch(f"/api/v1/admin/projects/{fake_id}", json={})).status_code == 401
    assert (
        await client.patch(
            f"/api/v1/admin/projects/{fake_id}/publish",
            json={"is_published": True},
        )
    ).status_code == 401
    assert (await client.delete(f"/api/v1/admin/projects/{fake_id}")).status_code == 401


async def test_upload_project_image_endpoint(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)

    async def _fake_upload(_file: object) -> str:
        return "https://res.cloudinary.com/demo/image/upload/v123/project.webp"

    monkeypatch.setattr(projects_router, "upload_project_image", _fake_upload)

    unauth = await client.post(
        "/api/v1/admin/projects/upload-image",
        files={"file": ("demo.webp", b"fake-image-bytes", "image/webp")},
    )
    assert unauth.status_code == 401

    resp = await client.post(
        "/api/v1/admin/projects/upload-image",
        headers=headers,
        files={"file": ("demo.webp", b"fake-image-bytes", "image/webp")},
    )
    assert resp.status_code == 201
    assert resp.json() == {"url": "https://res.cloudinary.com/demo/image/upload/v123/project.webp"}
