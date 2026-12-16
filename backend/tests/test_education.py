from uuid import uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password


async def _create_admin_headers(db_session: AsyncSession) -> dict[str, str]:
    admin = Admin(
        email="edu-admin@example.com",
        hashed_password=hash_password("SuperSecretPass123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    token, _ = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


async def test_education_crud_and_public_access(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    first = await client.post(
        "/api/v1/admin/education",
        headers=headers,
        json={
            "institution": "<b>State University</b>",
            "qualification": "B.Sc.",
            "field_of_study": "Computer Science",
            "start_date": "2018-09-01",
            "end_date": "2022-06-01",
            "description": "Focus on distributed systems and databases.",
        },
    )
    assert first.status_code == 201
    first_id = first.json()["id"]
    assert first.json()["institution"] == "State University"

    # Optional dates & description
    second = await client.post(
        "/api/v1/admin/education",
        headers=headers,
        json={
            "institution": "Cloud Institute",
            "qualification": "Certificate",
            "field_of_study": "Cloud Architecture",
            "start_date": "2023-01-01",
        },
    )
    assert second.status_code == 201
    assert second.json()["end_date"] is None
    assert second.json()["description"] is None

    # Public listing ordered by start_date DESC
    public_list = await client.get("/api/v1/public/education")
    assert public_list.status_code == 200
    body = public_list.json()
    assert body["total"] == 2
    assert [e["institution"] for e in body["items"]] == ["Cloud Institute", "State University"]

    # Public individual retrieval
    single = await client.get(f"/api/v1/public/education/{first_id}")
    assert single.status_code == 200
    assert single.json()["qualification"] == "B.Sc."

    # Update record
    updated = await client.patch(
        f"/api/v1/admin/education/{first_id}",
        headers=headers,
        json={"qualification": "B.Sc. (Hons)", "description": None},
    )
    assert updated.status_code == 200
    assert updated.json()["qualification"] == "B.Sc. (Hons)"
    assert updated.json()["description"] is None

    # Delete record
    deleted = await client.delete(f"/api/v1/admin/education/{first_id}", headers=headers)
    assert deleted.status_code == 204
    assert (await client.get(f"/api/v1/public/education/{first_id}")).status_code == 404


async def test_education_invalid_date_ranges(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    headers = await _create_admin_headers(db_session)

    bad_create = await client.post(
        "/api/v1/admin/education",
        headers=headers,
        json={
            "institution": "Tech College",
            "qualification": "Diploma",
            "field_of_study": "Software Engineering",
            "start_date": "2023-09-01",
            "end_date": "2022-05-01",
        },
    )
    assert bad_create.status_code == 422

    created = await client.post(
        "/api/v1/admin/education",
        headers=headers,
        json={
            "institution": "Tech College",
            "qualification": "Diploma",
            "field_of_study": "Software Engineering",
            "start_date": "2020-09-01",
            "end_date": "2022-05-01",
        },
    )
    assert created.status_code == 201
    edu_id = created.json()["id"]

    bad_patch = await client.patch(
        f"/api/v1/admin/education/{edu_id}",
        headers=headers,
        json={"end_date": "2019-01-01"},
    )
    assert bad_patch.status_code == 422


async def test_admin_education_endpoints_require_authentication(client: AsyncClient) -> None:
    fake_id = str(uuid4())
    assert (await client.get("/api/v1/admin/education")).status_code == 401
    assert (await client.post("/api/v1/admin/education", json={})).status_code == 401
    assert (await client.patch(f"/api/v1/admin/education/{fake_id}", json={})).status_code == 401
    assert (await client.delete(f"/api/v1/admin/education/{fake_id}")).status_code == 401
