"""
Safe, idempotent SQLite -> TiDB Cloud data migration utility for GrowthPilot AI.

Features:
- Never modifies or deletes the original SQLite database (backend/growthpilot.db).
- Creates a consistent online backup using sqlite3.Connection.backup() (WAL-safe).
- Normalizes & validates emails, detects duplicates or orphaned FK rows.
- Transfers users (preserving IDs, scrypt password hashes, google_sub, roles, status).
- Transfers ONLY active, non-expired, non-revoked sessions and non-expired, unused reset tokens.
- Idempotent: safe to re-run without duplicating users, sessions, or tokens.
- Verifies source vs. destination counts and critical record integrity.

Usage (from backend/):
  python scripts/migrate_sqlite_to_tidb.py --dry-run
  python scripts/migrate_sqlite_to_tidb.py --execute
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import func, select

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings, get_settings  # noqa: E402
from app.database import build_engine, check_db_connection, create_session_factory, db_session, init_db  # noqa: E402
from app.models import PasswordResetToken, User, UserSession  # noqa: E402


def _parse_iso_utc(raw: str | None) -> datetime | None:
    if not raw:
        return None
    dt = datetime.fromisoformat(raw)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def create_consistent_sqlite_backup(source_db: Path, backup_dir: Path) -> Path:
    """Creates a WAL-consistent snapshot of the source SQLite database."""
    if not source_db.is_file():
        raise FileNotFoundError(f"Source SQLite database not found: {source_db}")

    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = backup_dir / f"growthpilot_backup_{stamp}.db"

    with closing(sqlite3.connect(f"file:{source_db.as_posix()}?mode=ro", uri=True)) as src_conn:
        with closing(sqlite3.connect(backup_path)) as dst_conn:
            src_conn.backup(dst_conn)

    return backup_path


def migrate_sqlite_to_target(
    *,
    source_db: Path,
    target_settings: Settings,
    backup_dir: Path,
    dry_run: bool = True,
) -> dict:
    """
    Migrates users, active sessions, and active password reset tokens from a
    consistent SQLite backup into the configured target database (TiDB Cloud).
    """
    now = datetime.now(timezone.utc)
    backup_path = create_consistent_sqlite_backup(source_db, backup_dir)

    with closing(sqlite3.connect(backup_path)) as src:
        src.row_factory = sqlite3.Row
        src_users = src.execute("SELECT * FROM users").fetchall()
        src_sessions = src.execute("SELECT * FROM sessions").fetchall()
        src_tokens = src.execute("SELECT * FROM password_reset_tokens").fetchall()

    # Validate & deduplicate check on source users
    seen_emails: dict[str, str] = {}
    duplicate_emails: list[str] = []
    valid_user_ids: set[str] = set()
    normalized_users: list[dict] = []

    for row in src_users:
        email = (row["email"] or "").strip().lower()
        if not email or "@" not in email:
            raise ValueError(f"Invalid email found in source user id={row['id']}")
        if email in seen_emails and seen_emails[email] != row["id"]:
            duplicate_emails.append(email)
            continue
        seen_emails[email] = row["id"]
        valid_user_ids.add(row["id"])
        normalized_users.append(
            {
                "id": row["id"],
                "email": email,
                "full_name": (row["full_name"] or email.split("@")[0]).strip(),
                "password_hash": row["password_hash"],
                "google_sub": row["google_sub"],
                "auth_provider": row["auth_provider"] or "password",
                "role": row["role"] or "account_manager",
                "avatar_url": row["avatar_url"],
                "is_active": bool(row["is_active"]),
                "created_at": _parse_iso_utc(row["created_at"]) or now,
                "updated_at": _parse_iso_utc(row["updated_at"]) or now,
            }
        )

    if duplicate_emails:
        raise ValueError(f"Duplicate normalized emails detected in SQLite: {duplicate_emails}")

    # Filter sessions: copy ONLY active, non-revoked, non-expired sessions for valid users
    eligible_sessions: list[dict] = []
    skipped_expired_or_revoked_sessions = 0
    for row in src_sessions:
        expires_at = _parse_iso_utc(row["expires_at"])
        if (
            row["user_id"] not in valid_user_ids
            or row["revoked_at"] is not None
            or not expires_at
            or expires_at <= now
        ):
            skipped_expired_or_revoked_sessions += 1
            continue
        eligible_sessions.append(
            {
                "id": row["id"],
                "token_hash": row["token_hash"],
                "user_id": row["user_id"],
                "expires_at": expires_at,
                "created_at": _parse_iso_utc(row["created_at"]) or now,
                "revoked_at": None,
            }
        )

    # Filter reset tokens: copy ONLY unused, non-expired tokens for valid users
    eligible_tokens: list[dict] = []
    skipped_expired_or_used_tokens = 0
    for row in src_tokens:
        expires_at = _parse_iso_utc(row["expires_at"])
        if (
            row["user_id"] not in valid_user_ids
            or row["used_at"] is not None
            or not expires_at
            or expires_at <= now
        ):
            skipped_expired_or_used_tokens += 1
            continue
        eligible_tokens.append(
            {
                "id": row["id"],
                "user_id": row["user_id"],
                "token_hash": row["token_hash"],
                "expires_at": expires_at,
                "used_at": None,
                "created_at": _parse_iso_utc(row["created_at"]) or now,
            }
        )

    report = {
        "dry_run": dry_run,
        "target_backend": target_settings.database_backend,
        "backup_file": str(backup_path),
        "source_counts": {
            "users": len(src_users),
            "sessions_total": len(src_sessions),
            "sessions_eligible_active": len(eligible_sessions),
            "sessions_skipped_expired_or_revoked": skipped_expired_or_revoked_sessions,
            "reset_tokens_total": len(src_tokens),
            "reset_tokens_eligible_active": len(eligible_tokens),
            "reset_tokens_skipped_expired_or_used": skipped_expired_or_used_tokens,
        },
        "inserted": {"users": 0, "sessions": 0, "password_reset_tokens": 0},
        "skipped_existing": {"users": 0, "sessions": 0, "password_reset_tokens": 0},
        "destination_counts": {},
        "integrity_verified": False,
    }

    if dry_run:
        return report

    engine = build_engine(target_settings)
    try:
        if not check_db_connection(engine):
            raise RuntimeError("Could not connect to the target database.")
        init_db(engine)
        session_factory = create_session_factory(engine)

        with db_session(session_factory) as db:
            # 1. Users (check by ID or email or google_sub for idempotency)
            for u in normalized_users:
                existing_by_id = db.get(User, u["id"])
                existing_by_email = db.scalar(select(User).where(User.email == u["email"]))
                if existing_by_id or existing_by_email:
                    report["skipped_existing"]["users"] += 1
                    continue
                db.add(User(**u))
                report["inserted"]["users"] += 1
            db.flush()

            # 2. Active sessions
            for s in eligible_sessions:
                existing_s = db.scalar(
                    select(UserSession).where(
                        (UserSession.id == s["id"])
                        | (UserSession.token_hash == s["token_hash"])
                    )
                )
                if existing_s:
                    report["skipped_existing"]["sessions"] += 1
                    continue
                db.add(UserSession(**s))
                report["inserted"]["sessions"] += 1

            # 3. Active password reset tokens
            for t in eligible_tokens:
                existing_t = db.scalar(
                    select(PasswordResetToken).where(
                        (PasswordResetToken.id == t["id"])
                        | (PasswordResetToken.token_hash == t["token_hash"])
                    )
                )
                if existing_t:
                    report["skipped_existing"]["password_reset_tokens"] += 1
                    continue
                db.add(PasswordResetToken(**t))
                report["inserted"]["password_reset_tokens"] += 1

        # Post-migration verification
        with db_session(session_factory) as db:
            dst_users = db.scalar(select(func.count()).select_from(User)) or 0
            dst_sessions = db.scalar(select(func.count()).select_from(UserSession)) or 0
            dst_tokens = db.scalar(select(func.count()).select_from(PasswordResetToken)) or 0

            # Verify every migrated user exists with preserved role & password_hash
            missing_users = 0
            mismatched_hashes = 0
            for u in normalized_users:
                target_user = db.scalar(select(User).where(User.email == u["email"]))
                if not target_user:
                    missing_users += 1
                elif target_user.password_hash != u["password_hash"] or target_user.role != u["role"]:
                    mismatched_hashes += 1

            report["destination_counts"] = {
                "users": dst_users,
                "sessions": dst_sessions,
                "password_reset_tokens": dst_tokens,
            }
            report["integrity_verified"] = (
                dst_users >= len(normalized_users)
                and missing_users == 0
                and mismatched_hashes == 0
            )
    finally:
        engine.dispose()

    return report


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Safely migrate GrowthPilot AI data from SQLite to TiDB Cloud."
    )
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Write data to TiDB Cloud. Without this flag, runs in --dry-run mode.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Inspect source SQLite data and create a consistent backup without writing to TiDB.",
    )
    args = parser.parse_args()

    dry_run = not args.execute or args.dry_run
    settings = get_settings()

    if not dry_run and not settings.is_tidb_configured:
        print(
            "ERROR: TIDB_DATABASE_URL is not configured in backend/.env. "
            "Configure TiDB Cloud first before running --execute.",
            file=sys.stderr,
        )
        return 1

    report = migrate_sqlite_to_target(
        source_db=settings.database_path,
        target_settings=settings,
        backup_dir=BACKEND_DIR / "backups",
        dry_run=dry_run,
    )
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
