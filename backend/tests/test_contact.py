import smtplib
from datetime import UTC, datetime
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.models import Admin
from app.auth.security import create_access_token, hash_password
from app.contact import service as contact_service
from app.core import email as email_service


async def _create_admin_headers(db_session: AsyncSession) -> dict[str, str]:
    admin = Admin(
        email="contact-admin@example.com",
        hashed_password=hash_password("SuperSecretPass123!"),
        is_active=True,
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    token, _ = create_access_token(subject=str(admin.id))
    return {"Authorization": f"Bearer {token}"}


def _contact_payload(**overrides: object) -> dict[str, object]:
    data: dict[str, object] = {
        "name": "Jane Developer",
        "email": "Jane@Example.com",
        "subject": "Backend Collaboration",
        "message": "Hi, I loved your FastAPI architecture and would like to discuss a project.",
    }
    data.update(overrides)
    return data


async def test_submit_contact_success_persists_and_notifies(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)
    captured: list[dict[str, object]] = []

    async def _fake_notify(**kwargs: object) -> bool:
        captured.append(kwargs)
        return True

    monkeypatch.setattr(contact_service, "send_contact_notification", _fake_notify)

    resp = await client.post(
        "/api/v1/public/contact",
        json=_contact_payload(
            name="<b>Jane</b>",
            subject="Hello\r\nBcc: attacker@evil.com",
            message="<script>alert(1)</script>Interested in working together on a backend API.",
        ),
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["detail"] == "Message received successfully"
    message_id = body["id"]

    # Verify notification was triggered with sanitized inputs
    assert len(captured) == 1
    assert captured[0]["sender_name"] == "Jane"
    assert captured[0]["sender_email"] == "jane@example.com"
    assert "\r" not in str(captured[0]["subject"]) and "\n" not in str(captured[0]["subject"])
    assert "<script>" not in str(captured[0]["message"])

    # Verify persistence via admin endpoint
    saved = await client.get(f"/api/v1/admin/contact/{message_id}", headers=headers)
    assert saved.status_code == 200
    assert saved.json()["name"] == "Jane"
    assert saved.json()["email"] == "jane@example.com"
    assert saved.json()["is_read"] is False


async def test_email_failure_does_not_lose_saved_message(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)

    async def _failing_notify(**_kwargs: object) -> bool:
        raise RuntimeError("SMTP connection refused: secret-password-should-not-leak")

    monkeypatch.setattr(contact_service, "send_contact_notification", _failing_notify)

    resp = await client.post("/api/v1/public/contact", json=_contact_payload())
    assert resp.status_code == 201
    body = resp.json()
    assert "secret-password" not in str(body)
    assert "SMTP" not in str(body)

    # Message is still safely persisted in DB
    saved = await client.get(f"/api/v1/admin/contact/{body['id']}", headers=headers)
    assert saved.status_code == 200
    assert saved.json()["subject"] == "Backend Collaboration"


async def test_invalid_contact_submissions_rejected(client: AsyncClient) -> None:
    bad_email = await client.post(
        "/api/v1/public/contact",
        json=_contact_payload(email="not-an-email"),
    )
    assert bad_email.status_code == 422

    too_short = await client.post(
        "/api/v1/public/contact",
        json=_contact_payload(message="short"),
    )
    assert too_short.status_code == 422

    too_large = await client.post(
        "/api/v1/public/contact",
        json=_contact_payload(message="a" * 5001),
    )
    assert too_large.status_code == 422


async def test_admin_contact_list_read_unread_and_delete(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await _create_admin_headers(db_session)

    async def _noop_notify(**_kwargs: object) -> bool:
        return True

    monkeypatch.setattr(contact_service, "send_contact_notification", _noop_notify)

    first = (
        await client.post("/api/v1/public/contact", json=_contact_payload(subject="First inquiry"))
    ).json()
    second = (
        await client.post("/api/v1/public/contact", json=_contact_payload(subject="Second inquiry"))
    ).json()

    # List all (newest first) + unread_count
    listed = await client.get("/api/v1/admin/contact?page=1&page_size=10", headers=headers)
    assert listed.status_code == 200
    body = listed.json()
    assert body["total"] == 2
    assert body["unread_count"] == 2
    assert body["items"][0]["id"] == second["id"]
    assert body["items"][1]["id"] == first["id"]

    # Mark first as read
    mark_read = await client.patch(
        f"/api/v1/admin/contact/{first['id']}/read",
        headers=headers,
        json={"is_read": True},
    )
    assert mark_read.status_code == 200
    assert mark_read.json()["is_read"] is True

    # Filter unread only
    unread_only = await client.get("/api/v1/admin/contact?is_read=false", headers=headers)
    assert unread_only.status_code == 200
    assert unread_only.json()["total"] == 1
    assert unread_only.json()["unread_count"] == 1
    assert unread_only.json()["items"][0]["id"] == second["id"]

    # Mark first back to unread
    mark_unread = await client.patch(
        f"/api/v1/admin/contact/{first['id']}/read",
        headers=headers,
        json={"is_read": False},
    )
    assert mark_unread.status_code == 200
    assert mark_unread.json()["is_read"] is False

    # Delete message
    deleted = await client.delete(f"/api/v1/admin/contact/{first['id']}", headers=headers)
    assert deleted.status_code == 204
    missing = await client.get(f"/api/v1/admin/contact/{first['id']}", headers=headers)
    assert missing.status_code == 404


async def test_public_contact_rate_limiting(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _noop_notify(**_kwargs: object) -> bool:
        return True

    monkeypatch.setattr(contact_service, "send_contact_notification", _noop_notify)

    statuses = [
        (await client.post("/api/v1/public/contact", json=_contact_payload())).status_code
        for _ in range(6)
    ]
    assert statuses[:5] == [201, 201, 201, 201, 201]
    assert statuses[5] == 429


async def test_admin_contact_endpoints_require_authentication(client: AsyncClient) -> None:
    fake_id = str(uuid4())
    assert (await client.get("/api/v1/admin/contact")).status_code == 401
    assert (await client.get(f"/api/v1/admin/contact/{fake_id}")).status_code == 401
    assert (
        await client.patch(f"/api/v1/admin/contact/{fake_id}/read", json={"is_read": True})
    ).status_code == 401
    assert (await client.delete(f"/api/v1/admin/contact/{fake_id}")).status_code == 401


async def test_email_service_smtp_and_wazobia_mocks(monkeypatch: pytest.MonkeyPatch) -> None:
    # Verify HTML escaping prevents injection
    html_out = email_service.render_contact_notification_html(
        sender_name="<script>x</script>",
        sender_email="test@example.com",
        subject="<b>Hi</b>",
        message="Line 1\n<img src=x onerror=alert(1)>",
        submitted_at=datetime(2026, 12, 16, 10, 0, tzinfo=UTC),
    )
    assert "<script>" not in html_out
    assert "&lt;script&gt;x&lt;/script&gt;" in html_out

    # Test SMTP success and failure
    smtp_settings = SimpleNamespace(
        smtp_host="smtp.example.com",
        smtp_port=587,
        smtp_username="user@example.com",
        smtp_password="secret",
        smtp_use_tls=True,
        smtp_use_ssl=False,
        mail_from_email="noreply@example.com",
        contact_notification_email="owner@example.com",
        wazobia_mail_sending_api_key=None,
        wazobia_mail_api_url="https://app.wazobiamail.com/api/v1/sending/messages",
    )
    monkeypatch.setattr(email_service, "get_settings", lambda: smtp_settings)

    sent_messages: list[object] = []

    class _FakeSMTP:
        def __init__(self, _host: str, _port: int, timeout: int = 15) -> None:
            self.timeout = timeout

        def __enter__(self) -> "_FakeSMTP":
            return self

        def __exit__(self, *_args: object) -> None:
            return None

        def ehlo(self) -> None:
            return None

        def starttls(self) -> None:
            return None

        def login(self, _user: str, _password: str) -> None:
            return None

        def send_message(self, msg: object) -> None:
            sent_messages.append(msg)

    monkeypatch.setattr(smtplib, "SMTP", _FakeSMTP)
    ok = await email_service.send_contact_notification(
        sender_name="Alice",
        sender_email="alice@example.com",
        subject="Hello",
        message="Testing SMTP success.",
        submitted_at=datetime.now(UTC),
    )
    assert ok is True
    assert len(sent_messages) == 1

    class _FailingSMTP(_FakeSMTP):
        def send_message(self, _msg: object) -> None:
            raise smtplib.SMTPException("SMTP down")

    monkeypatch.setattr(smtplib, "SMTP", _FailingSMTP)
    failed = await email_service.send_contact_notification(
        sender_name="Alice",
        sender_email="alice@example.com",
        subject="Hello",
        message="Testing SMTP failure.",
        submitted_at=datetime.now(UTC),
    )
    assert failed is False

    # Test WazobiaMail HTTP API fallback when SMTP_HOST is not set
    wazobia_settings = SimpleNamespace(
        smtp_host=None,
        smtp_port=587,
        smtp_username=None,
        smtp_password=None,
        smtp_use_tls=True,
        smtp_use_ssl=False,
        mail_from_email="Portfolio <noreply@example.com>",
        contact_notification_email="owner@example.com",
        wazobia_mail_sending_api_key="wzbm_test_key",
        wazobia_mail_api_url="https://app.wazobiamail.com/api/v1/sending/messages",
    )
    monkeypatch.setattr(email_service, "get_settings", lambda: wazobia_settings)

    api_calls: list[dict[str, object]] = []

    class _FakeResponse:
        def raise_for_status(self) -> None:
            return None

    class _FakeAsyncClient:
        def __init__(self, timeout: float = 15.0) -> None:
            self.timeout = timeout

        async def __aenter__(self) -> "_FakeAsyncClient":
            return self

        async def __aexit__(self, *_args: object) -> None:
            return None

        async def post(
            self,
            url: str,
            headers: dict[str, str],
            json: dict[str, object],
        ) -> _FakeResponse:
            api_calls.append({"url": url, "headers": headers, "json": json})
            return _FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", _FakeAsyncClient)
    api_ok = await email_service.send_contact_notification(
        sender_name="Bob",
        sender_email="bob@example.com",
        subject="Wazobia Test",
        message="Testing WazobiaMail HTTP API delivery.",
        submitted_at=datetime.now(UTC),
    )
    assert api_ok is True
    assert len(api_calls) == 1
    assert api_calls[0]["headers"] == {
        "X-API-Key": "wzbm_test_key",
        "Content-Type": "application/json",
    }
