"""Security helpers: scrypt password hashing, token hashing, and Google ID token verification."""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from typing import Any

ALLOWED_GOOGLE_ISSUERS = frozenset(
    {
        "accounts.google.com",
        "https://accounts.google.com",
    }
)


class GoogleAuthError(Exception):
    """Raised when a Google ID token fails verification."""


class GoogleNotConfiguredError(Exception):
    """Raised when GOOGLE_CLIENT_ID is not configured on the backend."""


def hash_password(password: str) -> str:
    """Hashes a password using memory-hard scrypt with a per-user random salt."""
    salt = secrets.token_bytes(16)
    n, r, p = 16384, 8, 1
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=32)
    salt_b64 = base64.b64encode(salt).decode("ascii")
    hash_b64 = base64.b64encode(derived).decode("ascii")
    return f"scrypt${n}${r}${p}${salt_b64}${hash_b64}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Constant-time verification of a password against a stored scrypt hash."""
    if not stored_hash or not password:
        return False
    parts = stored_hash.split("$")
    if len(parts) != 6 or parts[0] != "scrypt":
        return False
    try:
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = base64.b64decode(parts[4])
        expected = base64.b64decode(parts[5])
        candidate = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected))
    except Exception:
        return False
    return hmac.compare_digest(candidate, expected)


def generate_opaque_token() -> str:
    """Generates a cryptographically strong URL-safe opaque token."""
    return secrets.token_urlsafe(32)


def hash_token(raw_token: str) -> str:
    """Returns SHA-256 hex digest of an opaque session or reset token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def verify_google_id_token(credential: str, expected_client_id: str) -> dict[str, Any]:
    """
    Cryptographically verifies a Google Identity Services ID token.
    Validates signature, audience (GOOGLE_CLIENT_ID), issuer, expiry, and email_verified.
    """
    if not expected_client_id:
        raise GoogleNotConfiguredError(
            "GOOGLE_CLIENT_ID is not configured on the backend."
        )
    if not credential or not isinstance(credential, str) or len(credential) > 8192:
        raise GoogleAuthError("Malformed Google credential.")

    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token as google_id_token
    except ImportError as exc:
        raise GoogleNotConfiguredError(
            "Backend dependency 'google-auth' is not installed."
        ) from exc

    try:
        payload = google_id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            audience=expected_client_id,
        )
    except Exception as exc:
        raise GoogleAuthError("Invalid or expired Google ID token.") from exc

    issuer = str(payload.get("iss") or "")
    if issuer not in ALLOWED_GOOGLE_ISSUERS:
        raise GoogleAuthError("Invalid Google token issuer.")

    if not payload.get("email_verified"):
        raise GoogleAuthError("Google account email is not verified.")

    email = str(payload.get("email") or "").strip().lower()
    sub = str(payload.get("sub") or "").strip()
    if not email or not sub:
        raise GoogleAuthError("Google token is missing required identity claims.")

    return {
        "sub": sub,
        "email": email,
        "name": str(payload.get("name") or email.split("@")[0]).strip(),
        "avatar_url": payload.get("picture"),
    }
