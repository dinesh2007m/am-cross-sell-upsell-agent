"""Automated tests for GrowthPilot AI SQLAlchemy + Alembic + Auth + SQLite-to-TiDB migrator."""

from __future__ import annotations

import os
import sqlite3
import ssl
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select, update
from sqlalchemy.exc import IntegrityError

from app.config import Settings, get_settings
from app.database import build_tidb_ssl_context, check_db_connection, db_session
from app.main import create_app
from app.models import PasswordResetToken, User, UserSession
from app.security import GoogleAuthError, hash_password, hash_token
from scripts.migrate_sqlite_to_tidb import migrate_sqlite_to_target


def make_test_settings(
    db_path: Path,
    *,
    tidb_database_url: str = "",
    google_client_id: str = "test-google-client-id.apps.googleusercontent.com",
    resend_api_key: str = "re_test_key_placeholder",
    email_from: str = "GrowthPilot AI <no-reply@example.test>",
    allowed_am_emails: tuple[str, ...] = (),
) -> Settings:
    return Settings(
        tidb_database_url=tidb_database_url,
        tidb_ssl_ca="",
        db_pool_size=5,
        db_max_overflow=10,
        db_pool_recycle=300,
        database_path=db_path,
        google_client_id=google_client_id,
        resend_api_key=resend_api_key,
        email_from=email_from,
        allowed_am_emails=allowed_am_emails,
        frontend_url="http://localhost:5173",
        cors_origins=("http://localhost:5173",),
        session_cookie_name="gp_session",
        session_ttl_hours=24,
        session_remember_ttl_days=30,
        reset_token_ttl_minutes=15,
        cookie_secure=False,
        cookie_samesite="lax",
    )


class TestGrowthPilotAuth(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_auth.db"
        self.settings = make_test_settings(self.db_path)
        self.app = create_app(self.settings)
        self.client = TestClient(self.app)

    def tearDown(self) -> None:
        self.app.state.engine.dispose()
        self.tmpdir.cleanup()

    def _register_user(
        self,
        name: str = "Dinesh M",
        email: str = "dinesh@example.com",
        password: str = "StrongPass123!",
    ):
        return self.client.post(
            "/auth/register",
            json={"name": name, "email": email, "password": password},
        )

    def test_00_db_connectivity_and_schema(self) -> None:
        self.assertTrue(check_db_connection(self.app.state.engine))
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        body = health.json()
        self.assertTrue(body["database_connected"])
        tables = set(inspect(self.app.state.engine).get_table_names())
        self.assertTrue({"users", "sessions", "password_reset_tokens"}.issubset(tables))

    def test_01_register_and_manual_login_valid_and_role_preserved(self) -> None:
        reg = self._register_user()
        self.assertEqual(reg.status_code, 201)
        self.assertTrue(reg.json()["authenticated"])
        self.assertEqual(reg.json()["user"]["email"], "dinesh@example.com")
        self.assertEqual(reg.json()["user"]["role"], "account_manager")
        self.assertIn("gp_session", reg.cookies)

        # Duplicate registration rejected cleanly (409 Conflict)
        dup = self._register_user()
        self.assertEqual(dup.status_code, 409)

        # Logout then log in manually with valid credentials
        self.client.post("/auth/logout")
        login = self.client.post(
            "/auth/login",
            json={
                "email": "dinesh@example.com",
                "password": "StrongPass123!",
                "remember_me": True,
            },
        )
        self.assertEqual(login.status_code, 200)
        self.assertTrue(login.json()["authenticated"])
        self.assertEqual(login.json()["user"]["role"], "account_manager")
        self.assertIn("gp_session", login.cookies)

        # Verify session restores user via /auth/me
        me = self.client.get("/auth/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["user"]["email"], "dinesh@example.com")

    def test_02_manual_login_incorrect_password(self) -> None:
        self._register_user()
        self.client.post("/auth/logout")

        bad = self.client.post(
            "/auth/login",
            json={"email": "dinesh@example.com", "password": "WrongPassword!"},
        )
        self.assertEqual(bad.status_code, 401)
        self.assertNotIn("gp_session", bad.cookies)

    def test_03_google_login_valid_and_account_linking_same_user_id(self) -> None:
        fake_profile = {
            "sub": "google-sub-123456",
            "email": "am.user@example.com",
            "name": "Account Manager",
            "avatar_url": "https://example.com/avatar.png",
        }
        with patch("app.main.verify_google_id_token", return_value=fake_profile):
            resp = self.client.post(
                "/auth/google",
                json={"credential": "x" * 64},
            )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["authenticated"])
        self.assertEqual(resp.json()["user"]["email"], "am.user@example.com")
        self.assertEqual(resp.json()["user"]["auth_provider"], "google")
        self.assertIn("gp_session", resp.cookies)

        # Linking onto an existing manual account must preserve the exact same user ID
        manual = self._register_user(email="linked@example.com")
        manual_id = manual.json()["user"]["id"]
        linked_profile = {
            "sub": "google-sub-999",
            "email": "linked@example.com",
            "name": "Linked User",
            "avatar_url": None,
        }
        with patch("app.main.verify_google_id_token", return_value=linked_profile):
            linked = self.client.post(
                "/auth/google",
                json={"credential": "y" * 64},
            )
        self.assertEqual(linked.status_code, 200)
        self.assertEqual(linked.json()["user"]["id"], manual_id)
        self.assertEqual(linked.json()["user"]["auth_provider"], "both")

    def test_04_google_login_invalid_token(self) -> None:
        with patch(
            "app.main.verify_google_id_token",
            side_effect=GoogleAuthError("Invalid or expired Google ID token."),
        ):
            resp = self.client.post(
                "/auth/google",
                json={"credential": "invalid-google-token-value-123456"},
            )
        self.assertEqual(resp.status_code, 401)
        self.assertNotIn("gp_session", resp.cookies)

    def test_05_forgot_password_registered_email_stores_hash_and_sends(self) -> None:
        self._register_user(email="resetme@example.com")
        captured: dict = {}

        async def fake_send(**kwargs):
            captured.update(kwargs)

        with patch("app.main.send_password_reset_email", side_effect=fake_send):
            resp = self.client.post(
                "/auth/forgot-password",
                json={"email": "resetme@example.com"},
            )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(captured["to_email"], "resetme@example.com")
        parsed = urlparse(captured["reset_url"])
        raw_token = parse_qs(parsed.query)["token"][0]

        # Confirm ONLY hashed token is persisted
        with db_session(self.app.state.session_factory) as db:
            row = db.scalar(select(PasswordResetToken))
            self.assertIsNotNone(row)
            self.assertNotEqual(row.token_hash, raw_token)
            self.assertEqual(row.token_hash, hash_token(raw_token))

    def test_06_forgot_password_unregistered_email_no_email_sent(self) -> None:
        called = False

        async def fake_send(**kwargs):
            nonlocal called
            called = True

        with patch("app.main.send_password_reset_email", side_effect=fake_send):
            resp = self.client.post(
                "/auth/forgot-password",
                json={"email": "nobody@example.com"},
            )
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(called)

    def test_07_and_08_reset_password_and_reject_reuse_or_expiry(self) -> None:
        self._register_user(email="pwchange@example.com", password="OldPassword123!")
        captured: dict = {}

        async def fake_send(**kwargs):
            captured.update(kwargs)

        with patch("app.main.send_password_reset_email", side_effect=fake_send):
            self.client.post("/auth/forgot-password", json={"email": "pwchange@example.com"})

        raw_token = parse_qs(urlparse(captured["reset_url"]).query)["token"][0]

        # TEST 7: Successfully reset password
        reset_ok = self.client.post(
            "/auth/reset-password",
            json={"token": raw_token, "new_password": "NewPassword456!"},
        )
        self.assertEqual(reset_ok.status_code, 200)

        # Old password must fail, new password must succeed
        self.assertEqual(
            self.client.post(
                "/auth/login",
                json={"email": "pwchange@example.com", "password": "OldPassword123!"},
            ).status_code,
            401,
        )
        self.assertEqual(
            self.client.post(
                "/auth/login",
                json={"email": "pwchange@example.com", "password": "NewPassword456!"},
            ).status_code,
            200,
        )

        # TEST 8a: Reusing already-used token must fail
        reuse = self.client.post(
            "/auth/reset-password",
            json={"token": raw_token, "new_password": "ThirdPassword789!"},
        )
        self.assertEqual(reuse.status_code, 400)

        # TEST 8b: Expired token must fail
        with patch("app.main.send_password_reset_email", side_effect=fake_send):
            self.client.post("/auth/forgot-password", json={"email": "pwchange@example.com"})
        expired_token = parse_qs(urlparse(captured["reset_url"]).query)["token"][0]
        past_dt = datetime.now(timezone.utc) - timedelta(minutes=5)
        with db_session(self.app.state.session_factory) as db:
            db.execute(
                update(PasswordResetToken)
                .where(PasswordResetToken.token_hash == hash_token(expired_token))
                .values(expires_at=past_dt)
            )
        expired_resp = self.client.post(
            "/auth/reset-password",
            json={"token": expired_token, "new_password": "FourthPassword789!"},
        )
        self.assertEqual(expired_resp.status_code, 400)

    def test_09_and_10_protected_me_unauthenticated_and_after_logout(self) -> None:
        # TEST 9: Unauthenticated access must fail with 401
        unauth = self.client.get("/auth/me")
        self.assertEqual(unauth.status_code, 401)

        # Login -> verify access -> logout -> verify revoked
        self._register_user(email="sessioncheck@example.com")
        self.assertEqual(self.client.get("/auth/me").status_code, 200)

        logout = self.client.post("/auth/logout")
        self.assertEqual(logout.status_code, 200)

        # TEST 10: After logout, /auth/me must return 401
        after_logout = self.client.get("/auth/me")
        self.assertEqual(after_logout.status_code, 401)

    def test_foreign_key_constraint_enforced(self) -> None:
        with self.assertRaises(IntegrityError):
            with db_session(self.app.state.session_factory) as db:
                db.add(
                    UserSession(
                        id="sess-orphan",
                        token_hash=hash_token("orphan-token"),
                        user_id="non-existent-user-id",
                        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
                        created_at=datetime.now(timezone.utc),
                    )
                )

    def test_forgot_password_rate_limit_returns_429(self) -> None:
        for _ in range(5):
            resp = self.client.post(
                "/auth/forgot-password",
                json={"email": "ratelimit@example.com"},
            )
            self.assertEqual(resp.status_code, 200)
        blocked = self.client.post(
            "/auth/forgot-password",
            json={"email": "ratelimit@example.com"},
        )
        self.assertEqual(blocked.status_code, 429)

    def test_resend_unconfigured_returns_503_honestly(self) -> None:
        unconf_db = Path(self.tmpdir.name) / "unconf.db"
        unconf_settings = make_test_settings(
            unconf_db,
            resend_api_key="",
            email_from="",
            google_client_id="",
        )
        unconf_app = create_app(unconf_settings)
        try:
            client = TestClient(unconf_app)
            health = client.get("/health").json()
            self.assertFalse(health["resend_configured"])
            self.assertFalse(health["google_oauth_configured"])

            fp = client.post("/auth/forgot-password", json={"email": "test@example.com"})
            self.assertEqual(fp.status_code, 503)

            gg = client.post("/auth/google", json={"credential": "z" * 40})
            self.assertEqual(gg.status_code, 503)
        finally:
            unconf_app.state.engine.dispose()

    def test_alembic_upgrade_creates_schema(self) -> None:
        alembic_db = Path(self.tmpdir.name) / "alembic_test.db"
        backend_dir = Path(__file__).resolve().parent.parent
        cfg = Config(str(backend_dir / "alembic.ini"))
        cfg.set_main_option("script_location", str(backend_dir / "alembic"))

        prev_db_path = os.environ.get("DATABASE_PATH")
        prev_tidb_url = os.environ.get("TIDB_DATABASE_URL")
        os.environ["DATABASE_PATH"] = str(alembic_db)
        os.environ["TIDB_DATABASE_URL"] = ""
        try:
            command.upgrade(cfg, "head")
        finally:
            if prev_db_path is None:
                os.environ.pop("DATABASE_PATH", None)
            else:
                os.environ["DATABASE_PATH"] = prev_db_path
            if prev_tidb_url is None:
                os.environ.pop("TIDB_DATABASE_URL", None)
            else:
                os.environ["TIDB_DATABASE_URL"] = prev_tidb_url

        with closing(sqlite3.connect(alembic_db)) as conn:
            tables = {
                r[0]
                for r in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                ).fetchall()
            }
        self.assertTrue({"users", "sessions", "password_reset_tokens", "alembic_version"}.issubset(tables))

    def test_sqlite_to_target_migrator_preserves_data_and_is_idempotent(self) -> None:
        # Prepare a sample source SQLite DB with 1 user, 1 active session, 1 expired session
        src_db = Path(self.tmpdir.name) / "src_growthpilot.db"
        src_settings = make_test_settings(src_db)
        src_app = create_app(src_settings)
        now = datetime.now(timezone.utc)
        pw_hash = hash_password("MigrateMe123!")

        with db_session(src_app.state.session_factory) as db:
            db.add(
                User(
                    id="user-mig-1",
                    email="migrated@example.com",
                    full_name="Migrated User",
                    password_hash=pw_hash,
                    google_sub="g-sub-mig-1",
                    auth_provider="both",
                    role="account_manager",
                    is_active=True,
                    created_at=now,
                    updated_at=now,
                )
            )
            db.flush()
            db.add(
                UserSession(
                    id="sess-active",
                    token_hash=hash_token("active-sess-tok"),
                    user_id="user-mig-1",
                    expires_at=now + timedelta(hours=4),
                    created_at=now,
                    revoked_at=None,
                )
            )
            db.add(
                UserSession(
                    id="sess-expired",
                    token_hash=hash_token("expired-sess-tok"),
                    user_id="user-mig-1",
                    expires_at=now - timedelta(hours=1),
                    created_at=now - timedelta(hours=5),
                    revoked_at=None,
                )
            )
        src_app.state.engine.dispose()

        dst_db = Path(self.tmpdir.name) / "dst_target.db"
        dst_settings = make_test_settings(dst_db)
        backup_dir = Path(self.tmpdir.name) / "backups"

        # Run migration once
        report1 = migrate_sqlite_to_target(
            source_db=src_db,
            target_settings=dst_settings,
            backup_dir=backup_dir,
            dry_run=False,
        )
        self.assertTrue(report1["integrity_verified"])
        self.assertEqual(report1["inserted"]["users"], 1)
        self.assertEqual(report1["inserted"]["sessions"], 1)
        self.assertEqual(report1["source_counts"]["sessions_skipped_expired_or_revoked"], 1)

        # Re-run idempotently: zero duplicates inserted
        report2 = migrate_sqlite_to_target(
            source_db=src_db,
            target_settings=dst_settings,
            backup_dir=backup_dir,
            dry_run=False,
        )
        self.assertTrue(report2["integrity_verified"])
        self.assertEqual(report2["inserted"]["users"], 0)
        self.assertEqual(report2["skipped_existing"]["users"], 1)
        self.assertEqual(report2["destination_counts"]["users"], 1)
        self.assertEqual(report2["destination_counts"]["sessions"], 1)

    def test_tidb_env_builder_and_strict_tls_context(self) -> None:
        backend_dir = Path(__file__).resolve().parent.parent
        ca_path = backend_dir / "certs" / "tidb-ca.pem"
        self.assertTrue(ca_path.is_file())

        ctx = build_tidb_ssl_context(str(ca_path))
        self.assertEqual(ctx.verify_mode, ssl.CERT_REQUIRED)
        self.assertTrue(ctx.check_hostname)

        # Placeholder TIDB_PASSWORD must NOT be treated as configured
        saved = {
            k: os.environ.get(k)
            for k in (
                "TIDB_DATABASE_URL",
                "TIDB_HOST",
                "TIDB_PORT",
                "TIDB_USER",
                "TIDB_PASSWORD",
                "TIDB_DATABASE",
                "TIDB_SSL_CA",
            )
        }
        try:
            os.environ["TIDB_DATABASE_URL"] = ""
            os.environ["TIDB_HOST"] = "gateway01.ap-southeast-1.prod.aws.tidbcloud.com"
            os.environ["TIDB_PORT"] = "4000"
            os.environ["TIDB_USER"] = "demo.root"
            os.environ["TIDB_PASSWORD"] = "your_tidb_password"
            os.environ["TIDB_DATABASE"] = "growthpilot"
            os.environ["TIDB_SSL_CA"] = "certs/tidb-ca.pem"

            s_placeholder = get_settings()
            self.assertFalse(s_placeholder.is_tidb_configured)
            self.assertEqual(s_placeholder.database_backend, "sqlite")

            os.environ["TIDB_PASSWORD"] = "p@ss:word/123"
            s_configured = get_settings()
            self.assertTrue(s_configured.is_tidb_configured)
            self.assertEqual(s_configured.database_backend, "tidb")
            self.assertTrue(
                s_configured.effective_database_url.startswith("mysql+pymysql://demo.root:")
            )
            self.assertTrue(s_configured.effective_database_url.endswith(":4000/growthpilot"))
            self.assertEqual(Path(s_configured.tidb_ssl_ca), ca_path.resolve())
        finally:
            for k, v in saved.items():
                if v is None:
                    os.environ.pop(k, None)
                else:
                    os.environ[k] = v


if __name__ == "__main__":
    unittest.main()
