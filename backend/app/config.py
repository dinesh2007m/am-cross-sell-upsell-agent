"""Centralized backend settings loaded from environment variables / backend/.env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import parse_qsl, quote_plus, urlencode, urlparse, urlunparse

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env_file(path: Path) -> None:
    """Loads key=value pairs from backend/.env without overriding existing env vars."""
    if not path.is_file():
        return
    try:
        from dotenv import load_dotenv

        load_dotenv(path, override=False)
        return
    except ImportError:
        pass

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env_file(BASE_DIR / ".env")


def _clean_secret_or_empty(value: str | None) -> str:
    cleaned = (value or "").strip()
    lowered = cleaned.lower()
    if not cleaned or lowered.startswith("your_") or "your_tidb_" in lowered:
        return ""
    return cleaned


def _parse_csv(raw: str | None) -> list[str]:
    if not raw:
        return []
    return [item.strip() for item in raw.split(",") if item.strip()]


def _normalize_tidb_url(raw_url: str) -> str:
    """
    Normalizes a TiDB / MySQL connection URL for SQLAlchemy + PyMySQL.
    - Converts `mysql://` to `mysql+pymysql://`.
    - Strips query parameters that PyMySQL handles via ssl.SSLContext (`ssl_ca`, `ssl_mode`, etc.).
    """
    cleaned = _clean_secret_or_empty(raw_url)
    if not cleaned:
        return ""

    if cleaned.startswith("mysql://"):
        cleaned = "mysql+pymysql://" + cleaned[len("mysql://") :]

    parsed = urlparse(cleaned)
    if parsed.query:
        filtered_qs = [
            (k, v)
            for k, v in parse_qsl(parsed.query, keep_blank_values=True)
            if k.lower() not in {"ssl_ca", "ssl-mode", "ssl_mode", "ssl_verify_cert", "ssl"}
        ]
        cleaned = urlunparse(parsed._replace(query=urlencode(filtered_qs)))

    return cleaned


def _build_tidb_url_from_parts() -> str:
    """Builds a mysql+pymysql:// URL from individual TIDB_* variables when all are configured."""
    host = _clean_secret_or_empty(os.getenv("TIDB_HOST"))
    port = (os.getenv("TIDB_PORT") or "4000").strip()
    user = _clean_secret_or_empty(os.getenv("TIDB_USER"))
    password = _clean_secret_or_empty(os.getenv("TIDB_PASSWORD"))
    database = _clean_secret_or_empty(os.getenv("TIDB_DATABASE")) or "growthpilot"

    if not (host and user and password):
        return ""

    encoded_user = quote_plus(user)
    encoded_pass = quote_plus(password)
    return f"mysql+pymysql://{encoded_user}:{encoded_pass}@{host}:{port}/{database}"


def _resolve_ssl_ca_path(raw_ca: str | None) -> str:
    cleaned = _clean_secret_or_empty(raw_ca)
    if cleaned:
        p = Path(cleaned)
        return str(p if p.is_absolute() else (BASE_DIR / p).resolve())
    default_ca = BASE_DIR / "certs" / "tidb-ca.pem"
    if default_ca.is_file():
        return str(default_ca.resolve())
    return ""


@dataclass(frozen=True)
class Settings:
    tidb_database_url: str
    tidb_ssl_ca: str
    db_pool_size: int
    db_max_overflow: int
    db_pool_recycle: int
    database_path: Path
    google_client_id: str
    resend_api_key: str
    email_from: str
    allowed_am_emails: tuple[str, ...]
    frontend_url: str
    cors_origins: tuple[str, ...]
    session_cookie_name: str
    session_ttl_hours: int
    session_remember_ttl_days: int
    reset_token_ttl_minutes: int
    cookie_secure: bool
    cookie_samesite: str

    @property
    def is_tidb_configured(self) -> bool:
        return bool(self.tidb_database_url)

    @property
    def database_backend(self) -> str:
        if self.tidb_database_url.startswith("mysql"):
            return "tidb"
        return "sqlite"

    @property
    def effective_database_url(self) -> str:
        if self.tidb_database_url:
            return self.tidb_database_url
        return f"sqlite:///{self.database_path.as_posix()}"

    @property
    def is_google_configured(self) -> bool:
        return bool(self.google_client_id)

    @property
    def is_resend_configured(self) -> bool:
        return bool(self.resend_api_key and self.email_from)

    def is_email_allowed(self, email: str) -> bool:
        if not self.allowed_am_emails:
            return True
        return email.strip().lower() in self.allowed_am_emails


def get_settings() -> Settings:
    frontend_url = (os.getenv("FRONTEND_URL") or "http://localhost:5173").strip().rstrip("/")
    cors_raw = os.getenv("CORS_ORIGINS")
    cors_origins = (
        tuple(_parse_csv(cors_raw))
        if cors_raw
        else (frontend_url, "http://localhost:5173", "http://127.0.0.1:5173")
    )
    allowed_emails = tuple(e.lower() for e in _parse_csv(os.getenv("ALLOWED_AM_EMAILS")))

    db_env = (os.getenv("DATABASE_PATH") or "growthpilot.db").strip()
    db_path = Path(db_env) if Path(db_env).is_absolute() else BASE_DIR / db_env

    samesite = (os.getenv("COOKIE_SAMESITE") or "lax").strip().lower()
    if samesite not in {"lax", "strict", "none"}:
        samesite = "lax"

    cookie_secure = (os.getenv("COOKIE_SECURE") or "false").strip().lower() in {
        "1",
        "true",
        "yes",
    }

    explicit_url = _normalize_tidb_url(os.getenv("TIDB_DATABASE_URL") or "")
    tidb_url = explicit_url or _build_tidb_url_from_parts()

    return Settings(
        tidb_database_url=tidb_url,
        tidb_ssl_ca=_resolve_ssl_ca_path(os.getenv("TIDB_SSL_CA")),
        db_pool_size=max(1, int(os.getenv("DB_POOL_SIZE") or "5")),
        db_max_overflow=max(0, int(os.getenv("DB_MAX_OVERFLOW") or "10")),
        db_pool_recycle=max(60, int(os.getenv("DB_POOL_RECYCLE") or "300")),
        database_path=db_path,
        google_client_id=_clean_secret_or_empty(os.getenv("GOOGLE_CLIENT_ID")),
        resend_api_key=_clean_secret_or_empty(os.getenv("RESEND_API_KEY")),
        email_from=_clean_secret_or_empty(os.getenv("EMAIL_FROM")),
        allowed_am_emails=allowed_emails,
        frontend_url=frontend_url,
        cors_origins=cors_origins,
        session_cookie_name=(os.getenv("SESSION_COOKIE_NAME") or "gp_session").strip(),
        session_ttl_hours=max(1, int(os.getenv("SESSION_TTL_HOURS") or "24")),
        session_remember_ttl_days=max(1, int(os.getenv("SESSION_REMEMBER_TTL_DAYS") or "30")),
        reset_token_ttl_minutes=max(5, int(os.getenv("RESET_TOKEN_TTL_MINUTES") or "15")),
        cookie_secure=cookie_secure,
        cookie_samesite=samesite,
    )
