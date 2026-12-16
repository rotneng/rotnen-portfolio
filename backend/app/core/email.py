import asyncio
import html
import logging
import smtplib
from datetime import datetime
from email.message import EmailMessage

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


def render_contact_notification_html(
    *,
    sender_name: str,
    sender_email: str,
    subject: str,
    message: str,
    submitted_at: datetime,
) -> str:
    safe_name = html.escape(sender_name)
    safe_email = html.escape(sender_email)
    safe_subject = html.escape(subject)
    safe_message = html.escape(message).replace("\n", "<br />")
    timestamp = html.escape(submitted_at.strftime("%Y-%m-%d %H:%M:%S UTC"))

    return (
        "<!DOCTYPE html>"
        "<html lang='en'>"
        "<body style='font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;'>"
        "<div style='max-width: 600px; margin: 0 auto; padding: 24px; "
        "border: 1px solid #e5e7eb; border-radius: 8px;'>"
        "<h2 style='margin-top: 0; color: #111827;'>New Portfolio Contact Message</h2>"
        f"<p><strong>From:</strong> {safe_name} (&lt;{safe_email}&gt;)</p>"
        f"<p><strong>Subject:</strong> {safe_subject}</p>"
        f"<p><strong>Submitted:</strong> {timestamp}</p>"
        "<hr style='border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;' />"
        f"<div style='white-space: normal;'>{safe_message}</div>"
        "</div>"
        "</body>"
        "</html>"
    )


def render_contact_notification_text(
    *,
    sender_name: str,
    sender_email: str,
    subject: str,
    message: str,
    submitted_at: datetime,
) -> str:
    timestamp = submitted_at.strftime("%Y-%m-%d %H:%M:%S UTC")
    return (
        "New Portfolio Contact Message\n"
        f"From: {sender_name} <{sender_email}>\n"
        f"Subject: {subject}\n"
        f"Submitted: {timestamp}\n\n"
        f"{message}\n"
    )


def _send_via_smtp_sync(
    settings: Settings,
    *,
    to_email: str,
    from_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    reply_to: str | None = None,
) -> None:
    msg = EmailMessage()
    msg["From"] = from_email
    msg["To"] = to_email
    msg["Subject"] = subject
    if reply_to:
        msg["Reply-To"] = reply_to

    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    assert settings.smtp_host is not None
    if settings.smtp_use_ssl:
        with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.ehlo()
            if settings.smtp_use_tls:
                server.starttls()
                server.ehlo()
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(msg)


async def _send_via_wazobia_api(
    settings: Settings,
    *,
    to_email: str,
    from_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    reply_to: str | None = None,
) -> None:
    assert settings.wazobia_mail_sending_api_key is not None
    headers = {
        "X-API-Key": settings.wazobia_mail_sending_api_key,
        "Content-Type": "application/json",
    }
    payload: dict[str, object] = {
        "to": [to_email],
        "content": {
            "from": from_email,
            "subject": subject,
            "htmlBody": html_body,
            "textBody": text_body,
        },
    }
    if reply_to:
        payload["replyTo"] = reply_to

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(
            settings.wazobia_mail_api_url,
            headers=headers,
            json=payload,
        )
        response.raise_for_status()


async def send_email(
    *,
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    reply_to: str | None = None,
) -> bool:
    """Send an email via configured SMTP or WazobiaMail API. Never raises on delivery error."""
    settings = get_settings()
    from_email = (
        settings.mail_from_email
        or settings.smtp_username
        or settings.contact_notification_email
    )
    if not from_email:
        logger.warning("Email notification skipped: MAIL_FROM_EMAIL is not configured.")
        return False

    try:
        if settings.smtp_host:
            await asyncio.to_thread(
                _send_via_smtp_sync,
                settings,
                to_email=to_email,
                from_email=from_email,
                subject=subject,
                html_body=html_body,
                text_body=text_body,
                reply_to=reply_to,
            )
            return True

        if settings.wazobia_mail_sending_api_key:
            await _send_via_wazobia_api(
                settings,
                to_email=to_email,
                from_email=from_email,
                subject=subject,
                html_body=html_body,
                text_body=text_body,
                reply_to=reply_to,
            )
            return True

        logger.warning(
            "Email notification skipped: neither SMTP_HOST nor WAZOBIA_MAIL_SENDING_API_KEY is set."
        )
        return False
    except Exception:
        logger.exception("Failed to send email notification")
        return False


async def send_contact_notification(
    *,
    sender_name: str,
    sender_email: str,
    subject: str,
    message: str,
    submitted_at: datetime,
) -> bool:
    settings = get_settings()
    recipient = settings.contact_notification_email
    if not recipient:
        logger.warning(
            "Contact notification skipped: CONTACT_NOTIFICATION_EMAIL is not configured."
        )
        return False

    email_subject = f"[Portfolio Contact] {subject}"
    html_body = render_contact_notification_html(
        sender_name=sender_name,
        sender_email=sender_email,
        subject=subject,
        message=message,
        submitted_at=submitted_at,
    )
    text_body = render_contact_notification_text(
        sender_name=sender_name,
        sender_email=sender_email,
        subject=subject,
        message=message,
        submitted_at=submitted_at,
    )
    return await send_email(
        to_email=recipient,
        subject=email_subject,
        html_body=html_body,
        text_body=text_body,
        reply_to=sender_email,
    )
