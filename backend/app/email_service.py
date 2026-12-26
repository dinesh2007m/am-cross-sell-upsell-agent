"""Transactional email delivery via the official Resend REST API."""

from __future__ import annotations

import html
import httpx

RESEND_API_URL = "https://api.resend.com/emails"


class EmailNotConfiguredError(Exception):
    """Raised when RESEND_API_KEY or EMAIL_FROM is not configured."""


class EmailDeliveryError(Exception):
    """Raised when Resend rejects or fails to deliver an email."""


async def send_password_reset_email(
    *,
    api_key: str,
    email_from: str,
    to_email: str,
    user_name: str,
    reset_url: str,
    expires_minutes: int,
) -> None:
    """
    Sends a password reset email through Resend.
    Never fakes success — raises explicit errors if unconfigured or rejected.
    """
    if not api_key or not email_from:
        raise EmailNotConfiguredError(
            "RESEND_API_KEY and EMAIL_FROM must be configured on the backend."
        )

    safe_name = html.escape(user_name or "there")
    safe_url = html.escape(reset_url, quote=True)

    html_body = f"""
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #1f1238;">
      <h2 style="margin: 0 0 12px; font-size: 22px; color: #6B3EE8;">GrowthPilot AI</h2>
      <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6;">Hi {safe_name},</p>
      <p style="margin: 0 0 20px; font-size: 15px; line-height: 1.6;">
        We received a request to reset your GrowthPilot AI password. Click the button below to choose a new password.
        This link expires in <strong>{expires_minutes} minutes</strong> and can only be used once.
      </p>
      <p style="margin: 24px 0;">
        <a href="{safe_url}" style="display: inline-block; background: #774BF2; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 999px;">
          Reset Password
        </a>
      </p>
      <p style="margin: 16px 0 0; font-size: 13px; color: #5b4d70; line-height: 1.5;">
        If you didn't request this change, you can safely ignore this email.
      </p>
    </div>
    """

    text_body = (
        f"Hi {user_name or 'there'},\n\n"
        f"We received a request to reset your GrowthPilot AI password.\n"
        f"Open this link to choose a new password (expires in {expires_minutes} minutes):\n\n"
        f"{reset_url}\n\n"
        f"If you didn't request this change, you can safely ignore this email.\n"
    )

    payload = {
        "from": email_from,
        "to": [to_email],
        "subject": "Reset your GrowthPilot AI password",
        "html": html_body,
        "text": text_body,
    }

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.post(
                RESEND_API_URL,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
    except Exception as exc:
        raise EmailDeliveryError("Could not reach the email delivery service.") from exc

    if response.status_code >= 400:
        detail = ""
        try:
            err_json = response.json()
            if isinstance(err_json, dict) and err_json.get("message"):
                detail = f" {err_json['message']}"
        except Exception:
            pass
        raise EmailDeliveryError(
            f"Resend rejected the email request (HTTP {response.status_code}).{detail}"
        )
