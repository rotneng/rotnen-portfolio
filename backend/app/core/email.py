import asyncio
import html
import logging
import smtplib
from datetime import datetime
from email.message import EmailMessage
from urllib.parse import quote

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


def _resolve_admin_inbox_url() -> str:
    settings = get_settings()
    for origin in getattr(settings, "cors_origins", []):
        if origin.startswith("https://"):
            return f"{origin.rstrip('/')}/admin/messages"
    return "https://rot-nen.vercel.app/admin/messages"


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
    safe_message = html.escape(message).replace("\r\n", "\n").replace("\n", "<br />")
    timestamp = html.escape(submitted_at.strftime("%b %d, %Y at %H:%M UTC"))
    reply_href = f"mailto:{quote(sender_email)}?subject={quote(f'Re: {subject}')}"
    inbox_href = html.escape(_resolve_admin_inbox_url())
    preheader = html.escape(f"New portfolio message from {sender_name}: {subject}")

    return f"""<!DOCTYPE html>
<html lang="en" style="background-color:#080808;color-scheme:dark;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>New Portfolio Message</title>
  <style>
    :root {{ color-scheme: dark; supported-color-schemes: dark; }}
    html, body {{ background-color: #080808 !important; color: #FFFFFF !important; }}
    @media (prefers-color-scheme: dark) {{
      .email-bg {{ background-color: #080808 !important; }}
      .email-card {{ background-color: #171717 !important; border-color: #292929 !important; }}
      .email-surface {{ background-color: #111111 !important; border-color: #292929 !important; }}
      .email-text {{ color: #FFFFFF !important; }}
      .email-muted {{ color: #A3A3A3 !important; }}
    }}
  </style>
</head>
<body bgcolor="#080808" class="email-bg" style="margin:0;padding:0;background-color:#080808;color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    {preheader}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#080808" class="email-bg" style="background-color:#080808;padding:36px 16px;">
    <tr>
      <td align="center" bgcolor="#080808" style="background-color:#080808;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#171717" class="email-card" style="max-width:600px;background-color:#171717;border:1px solid #292929;border-radius:14px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td bgcolor="#111111" class="email-surface" style="background-color:#111111;padding:24px 28px;border-bottom:1px solid #292929;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" valign="middle" width="34" height="34" bgcolor="#FFFFFF" style="width:34px;height:34px;background-color:#FFFFFF;border:1px solid #292929;border-radius:7px;font-family:'JetBrains Mono',Consolas,monospace;font-size:12px;font-weight:700;color:#080808;letter-spacing:0.05em;">
                          MG
                        </td>
                        <td class="email-text" style="padding-left:12px;font-size:15px;font-weight:600;color:#FFFFFF;letter-spacing:-0.01em;">
                          Murotnen Goyit
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 11px;background-color:#171717;border:1px solid #292929;border-radius:9999px;font-family:'JetBrains Mono',Consolas,monospace;font-size:11px;color:#A3A3A3;letter-spacing:0.06em;text-transform:uppercase;">
                      New Message
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Intro & Subject -->
          <tr>
            <td bgcolor="#171717" class="email-card" style="background-color:#171717;padding:28px 28px 18px 28px;">
              <p class="email-muted" style="margin:0 0 6px 0;font-family:'JetBrains Mono',Consolas,monospace;font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#A3A3A3;">
                Portfolio Contact Form
              </p>
              <h1 class="email-text" style="margin:0;font-size:22px;line-height:1.3;font-weight:600;color:#FFFFFF;letter-spacing:-0.02em;">
                {safe_subject}
              </h1>
            </td>
          </tr>

          <!-- Sender Metadata -->
          <tr>
            <td bgcolor="#171717" class="email-card" style="background-color:#171717;padding:0 28px 20px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#111111" class="email-surface" style="background-color:#111111;border:1px solid #292929;border-radius:10px;">
                <tr>
                  <td bgcolor="#111111" style="background-color:#111111;padding:14px 18px;border-bottom:1px solid #292929;">
                    <span style="display:block;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#737373;margin-bottom:3px;">
                      From
                    </span>
                    <span class="email-text" style="font-size:14px;font-weight:600;color:#FFFFFF;">
                      {safe_name}
                    </span>
                    <span class="email-muted" style="font-size:13px;color:#A3A3A3;">
                      &nbsp;&middot;&nbsp;
                      <a href="mailto:{safe_email}" style="color:#FFFFFF;text-decoration:underline;">{safe_email}</a>
                    </span>
                  </td>
                </tr>
                <tr>
                  <td bgcolor="#111111" style="background-color:#111111;padding:12px 18px;">
                    <span style="display:block;font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#737373;margin-bottom:3px;">
                      Received
                    </span>
                    <span class="email-muted" style="font-family:'JetBrains Mono',Consolas,monospace;font-size:12px;color:#A3A3A3;">
                      {timestamp}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Message Body -->
          <tr>
            <td bgcolor="#171717" class="email-card" style="background-color:#171717;padding:0 28px 24px 28px;">
              <p class="email-muted" style="margin:0 0 8px 0;font-family:'JetBrains Mono',Consolas,monospace;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#A3A3A3;">
                Message
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#111111" class="email-surface" style="background-color:#111111;border:1px solid #292929;border-radius:10px;">
                <tr>
                  <td bgcolor="#111111" style="background-color:#111111;padding:18px 20px;font-size:15px;line-height:1.7;color:#E5E5E5;word-break:break-word;">
                    {safe_message}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Action Buttons -->
          <tr>
            <td bgcolor="#171717" class="email-card" style="background-color:#171717;padding:0 28px 28px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td bgcolor="#FFFFFF" style="background-color:#FFFFFF;border-radius:8px;">
                    <a href="{reply_href}" style="display:inline-block;padding:11px 20px;font-size:14px;font-weight:600;color:#080808;text-decoration:none;">
                      Reply to {safe_name}
                    </a>
                  </td>
                  <td style="width:12px;"></td>
                  <td bgcolor="#111111" style="background-color:#111111;border:1px solid #292929;border-radius:8px;">
                    <a href="{inbox_href}" style="display:inline-block;padding:10px 18px;font-size:14px;font-weight:500;color:#FFFFFF;text-decoration:none;">
                      Open Admin Inbox
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td bgcolor="#111111" class="email-surface" style="background-color:#111111;padding:18px 28px;border-top:1px solid #292929;">
              <p style="margin:0;font-size:12px;line-height:1.6;color:#737373;">
                You can reply directly to this email to respond to <strong style="color:#A3A3A3;">{safe_name}</strong>.
                This message has also been saved to your portfolio admin inbox.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def render_contact_notification_text(
    *,
    sender_name: str,
    sender_email: str,
    subject: str,
    message: str,
    submitted_at: datetime,
) -> str:
    timestamp = submitted_at.strftime("%b %d, %Y at %H:%M UTC")
    inbox_url = _resolve_admin_inbox_url()
    return (
        "NEW PORTFOLIO CONTACT MESSAGE\n"
        "==============================\n"
        f"Subject:  {subject}\n"
        f"From:     {sender_name} <{sender_email}>\n"
        f"Received: {timestamp}\n"
        "------------------------------\n\n"
        f"{message}\n\n"
        "------------------------------\n"
        f"Reply directly to this email or view in your admin inbox: {inbox_url}\n"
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
