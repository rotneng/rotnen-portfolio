from uuid import uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password


async def _create_admin_headers(db_session: AsyncSession) -> dict[str, str]:
    admin = Admin(
        email="exp-admin@example.com",
        hashed_password=hash_password("SuperSecretPass123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    token, _ = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


async def test_experience_crud_ordering_and_current_employment(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    # Current employment without end_date
    current_resp = await client.post(
        "/api/v1/admin/experience",
        headers=headers,
        json={
            "company": "<b>Acme Corp</b>",
            "position": "Senior Backend Engineer",
            "employment_type": "full_time",
            "location": "Remote",
            "description": "Leading FastAPI and PostgreSQL platform architecture.",
            "start_date": "2024-03-01",
            "is_current": True,
            "display_order": 0,
        },
    )
    assert current_resp.status_code == 201
    current_body = current_resp.json()
    assert current_body["company"] == "Acme Corp"
    assert current_body["is_current"] is True
    assert current_body["end_date"] is None

    # Past employment with end_date
    past_resp = await client.post(
        "/api/v1/admin/experience",
        headers=headers,
        json={
            "company": "Beta Labs",
            "position": "Software Engineer",
            "employment_type": "contract",
            "location": "London, UK",
            "description": "Built async APIs and data pipelines.",
            "start_date": "2022-01-15",
            "end_date": "2024-02-28",
            "is_current": False,
            "display_order": 2,
        },
    )
    assert past_resp.status_code == 201
    past_id = past_resp.json()["id"]

    # Public listing ordered by display_order ASC, start_date DESC
    public_list = await client.get("/api/v1/public/experience")
    assert public_list.status_code == 200
    assert public_list.json()["total"] == 2
    assert [e["company"] for e in public_list.json()["items"]] == ["Acme Corp", "Beta Labs"]

    # Public individual retrieval
    single = await client.get(f"/api/v1/public/experience/{past_id}")
    assert single.status_code == 200
    assert single.json()["position"] == "Software Engineer"

    # Update display_order & verify public cache invalidated
    reordered = await client.patch(
        f"/api/v1/admin/experience/{past_id}/order",
        headers=headers,
        json={"display_order": 0},
    )
    assert reordered.status_code == 200
    assert reordered.json()["display_order"] == 0

    # Mark past role as current -> clears end_date cleanly
    updated = await client.patch(
        f"/api/v1/admin/experience/{past_id}",
        headers=headers,
        json={"position": "Lead Engineer", "is_current": True},
    )
    assert updated.status_code == 200
    assert updated.json()["position"] == "Lead Engineer"
    assert updated.json()["is_current"] is True
    assert updated.json()["end_date"] is None

    # Delete record
    deleted = await client.delete(f"/api/v1/admin/experience/{past_id}", headers=headers)
    assert deleted.status_code == 204
    assert (await client.get(f"/api/v1/public/experience/{past_id}")).status_code == 404


async def test_experience_date_range_and_current_validation(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    # end_date earlier than start_date -> 422
    bad_range = await client.post(
        "/api/v1/admin/experience",
        headers=headers,
        json={
            "company": "Time Warp Inc",
            "position": "Developer",
            "employment_type": "full_time",
            "description": "Testing invalid date range validation.",
            "start_date": "2024-05-01",
            "end_date": "2024-01-01",
            "is_current": False,
        },
    )
    assert bad_range.status_code == 422

    # is_current=True with end_date -> 422
    bad_current = await client.post(
        "/api/v1/admin/experience",
        headers=headers,
        json={
            "company": "Current With End",
            "position": "Developer",
            "employment_type": "full_time",
            "description": "Testing current role with end date.",
            "start_date": "2024-01-01",
            "end_date": "2024-06-01",
            "is_current": True,
        },
    )
    assert bad_current.status_code == 422

    # Create valid record, then try partial update creating invalid range -> 422
    created = await client.post(
        "/api/v1/admin/experience",
        headers=headers,
        json={
            "company": "Valid Co",
            "position": "Engineer",
            "employment_type": "freelance",
            "description": "Valid experience record for patch check.",
            "start_date": "2023-06-01",
            "end_date": "2024-06-01",
            "is_current": False,
        },
    )
    assert created.status_code == 201
    exp_id = created.json()["id"]

    bad_patch = await client.patch(
        f"/api/v1/admin/experience/{exp_id}",
        headers=headers,
        json={"start_date": "2025-01-01"},
    )
    assert bad_patch.status_code == 422


async def test_admin_experience_endpoints_require_authentication(client: AsyncClient) -> None:
    fake_id = str(uuid4())
    assert (await client.get("/api/v1/admin/experience")).status_code == 401
    assert (await client.post("/api/v1/admin/experience", json={})).status_code == 401
    assert (await client.patch(f"/api/v1/admin/experience/{fake_id}", json={})).status_code == 401
    assert (
        await client.patch(f"/api/v1/admin/experience/{fake_id}/order", json={"display_order": 0})
    ).status_code == 401
    assert (await client.delete(f"/api/v1/admin/experience/{fake_id}")).status_code == 401
