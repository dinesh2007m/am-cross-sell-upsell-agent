"""GrowthPilot AI — FastAPI Authentication Service (SQLAlchemy + TiDB Cloud)."""

from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from .config import Settings, get_settings
from .database import (
    build_engine,
    check_db_connection,
    create_session_factory,
    db_session,
    init_db,
)
from .email_service import (
    EmailDeliveryError,
    EmailNotConfiguredError,
    send_password_reset_email,
)
from .models import PasswordResetToken, User, UserSession
from .schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    HealthResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    UserPublic,
)
from .security import (
    GoogleAuthError,
    GoogleNotConfiguredError,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_google_id_token,
    verify_password,
)

logger = logging.getLogger("growthpilot.auth")


class _SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter to protect sensitive auth endpoints."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many password reset requests. Please wait a minute and try again.",
            )
        bucket.append(now)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _user_to_public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        email=user.email,
        name=user.full_name,
        role=user.role,
        avatar_url=user.avatar_url,
        auth_provider=user.auth_provider,
    )


def _create_session_and_set_cookie(
    *,
    session: Session,
    response: Response,
    settings: Settings,
    user_id: str,
    remember_me: bool = False,
) -> None:
    raw_token = generate_opaque_token()
    token_hash = hash_token(raw_token)
    now = _utcnow()
    ttl = (
        timedelta(days=settings.session_remember_ttl_days)
        if remember_me
        else timedelta(hours=settings.session_ttl_hours)
    )
    expires_at = now + ttl

    session.add(
        UserSession(
            id=str(uuid.uuid4()),
            token_hash=token_hash,
            user_id=user_id,
            expires_at=expires_at,
            created_at=now,
            revoked_at=None,
        )
    )

    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


def _clear_session_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


def _get_current_user(
    request: Request,
    settings: Settings,
    session_factory: sessionmaker[Session],
) -> User:
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated.",
        )

    token_hash = hash_token(raw_token)
    with db_session(session_factory) as db:
        row = db.execute(
            select(UserSession, User)
            .join(User, User.id == UserSession.user_id)
            .where(UserSession.token_hash == token_hash)
        ).first()

        if not row:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session is invalid or revoked.",
            )

        user_session, user = row
        if user_session.revoked_at is not None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session is invalid or revoked.",
            )

        if _ensure_utc(user_session.expires_at) <= _utcnow():
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired.",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is disabled.",
            )

        db.expunge(user)
        return user


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    app_settings = custom_settings or get_settings()
    engine = build_engine(app_settings)
    session_factory = create_session_factory(engine)
    init_db(engine)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        engine.dispose()

    app = FastAPI(
        title="GrowthPilot AI Auth API",
        version="0.2.0",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    app.state.settings = app_settings
    app.state.engine = engine
    app.state.session_factory = session_factory

    forgot_limiter = _SlidingWindowRateLimiter(max_requests=5, window_seconds=60)
    reset_limiter = _SlidingWindowRateLimiter(max_requests=10, window_seconds=60)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(app_settings.cors_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
    )

    def settings_dep() -> Settings:
        return app.state.settings

    @app.get("/health", response_model=HealthResponse, tags=["system"])
    def health(settings: Settings = Depends(settings_dep)) -> HealthResponse:
        return HealthResponse(
            status="ok",
            database_backend=settings.database_backend,
            database_connected=check_db_connection(app.state.engine),
            google_oauth_configured=settings.is_google_configured,
            resend_configured=settings.is_resend_configured,
        )

    @app.post(
        "/auth/register",
        response_model=AuthResponse,
        status_code=status.HTTP_201_CREATED,
        tags=["auth"],
    )
    def register(
        payload: RegisterRequest,
        response: Response,
        settings: Settings = Depends(settings_dep),
    ) -> AuthResponse:
        if not settings.is_email_allowed(payload.email):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This email is not authorized to register for GrowthPilot AI.",
            )

        now = _utcnow()
        user_id = str(uuid.uuid4())
        password_hash = hash_password(payload.password)

        try:
            with db_session(app.state.session_factory) as db:
                existing = db.scalar(
                    select(User.id).where(User.email == payload.email)
                )
                if existing:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="An account with this email already exists.",
                    )

                user = User(
                    id=user_id,
                    email=payload.email,
                    full_name=payload.name,
                    password_hash=password_hash,
                    google_sub=None,
                    auth_provider="password",
                    role="account_manager",
                    avatar_url=None,
                    is_active=True,
                    created_at=now,
                    updated_at=now,
                )
                db.add(user)
                db.flush()

                _create_session_and_set_cookie(
                    session=db,
                    response=response,
                    settings=settings,
                    user_id=user.id,
                    remember_me=False,
                )
                db.expunge(user)
        except IntegrityError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            ) from exc

        return AuthResponse(authenticated=True, user=_user_to_public(user))

    @app.post("/auth/login", response_model=AuthResponse, tags=["auth"])
    def login(
        payload: LoginRequest,
        response: Response,
        settings: Settings = Depends(settings_dep),
    ) -> AuthResponse:
        with db_session(app.state.session_factory) as db:
            user = db.scalar(select(User).where(User.email == payload.email))

            if not user or not verify_password(payload.password, user.password_hash):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid email address or password.",
                )

            if not user.is_active or not settings.is_email_allowed(user.email):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Your account is not authorized to access GrowthPilot AI.",
                )

            _create_session_and_set_cookie(
                session=db,
                response=response,
                settings=settings,
                user_id=user.id,
                remember_me=payload.remember_me,
            )
            db.expunge(user)

        return AuthResponse(authenticated=True, user=_user_to_public(user))

    @app.post("/auth/google", response_model=AuthResponse, tags=["auth"])
    def google_login(
        payload: GoogleAuthRequest,
        response: Response,
        settings: Settings = Depends(settings_dep),
    ) -> AuthResponse:
        try:
            google_profile = verify_google_id_token(
                payload.credential,
                settings.google_client_id,
            )
        except GoogleNotConfiguredError as exc:
            logger.warning("Google OAuth unavailable: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Google authentication is not configured on the backend.",
            ) from exc
        except GoogleAuthError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Google credential could not be verified.",
            ) from exc

        email = google_profile["email"]
        if not settings.is_email_allowed(email):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your Google account is not authorized to access GrowthPilot AI.",
            )

        now = _utcnow()
        with db_session(app.state.session_factory) as db:
            user = db.scalar(
                select(User).where(
                    or_(User.email == email, User.google_sub == google_profile["sub"])
                )
            )

            if user:
                if not user.is_active:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Your account is disabled.",
                    )
                next_provider = (
                    "both"
                    if user.auth_provider in {"password", "both"} and user.password_hash
                    else "google"
                )
                user.google_sub = google_profile["sub"]
                user.auth_provider = next_provider
                if not user.full_name:
                    user.full_name = google_profile["name"]
                if google_profile["avatar_url"]:
                    user.avatar_url = google_profile["avatar_url"]
                user.updated_at = now
            else:
                user = User(
                    id=str(uuid.uuid4()),
                    email=email,
                    full_name=google_profile["name"],
                    password_hash=None,
                    google_sub=google_profile["sub"],
                    auth_provider="google",
                    role="account_manager",
                    avatar_url=google_profile["avatar_url"],
                    is_active=True,
                    created_at=now,
                    updated_at=now,
                )
                db.add(user)
                db.flush()

            _create_session_and_set_cookie(
                session=db,
                response=response,
                settings=settings,
                user_id=user.id,
                remember_me=False,
            )
            db.expunge(user)

        return AuthResponse(authenticated=True, user=_user_to_public(user))

    @app.get("/auth/me", response_model=AuthResponse, tags=["auth"])
    def me(
        request: Request,
        settings: Settings = Depends(settings_dep),
    ) -> AuthResponse:
        user = _get_current_user(request, settings, app.state.session_factory)
        return AuthResponse(authenticated=True, user=_user_to_public(user))

    @app.post("/auth/logout", response_model=MessageResponse, tags=["auth"])
    def logout(
        request: Request,
        response: Response,
        settings: Settings = Depends(settings_dep),
    ) -> MessageResponse:
        raw_token = request.cookies.get(settings.session_cookie_name)
        if raw_token:
            token_hash = hash_token(raw_token)
            with db_session(app.state.session_factory) as db:
                db.execute(
                    update(UserSession)
                    .where(
                        UserSession.token_hash == token_hash,
                        UserSession.revoked_at.is_(None),
                    )
                    .values(revoked_at=_utcnow())
                )
        _clear_session_cookie(response, settings)
        return MessageResponse(message="Signed out successfully.")

    @app.post("/auth/forgot-password", response_model=MessageResponse, tags=["auth"])
    async def forgot_password(
        request: Request,
        payload: ForgotPasswordRequest,
        settings: Settings = Depends(settings_dep),
    ) -> MessageResponse:
        client_ip = request.client.host if request.client else "unknown"
        forgot_limiter.check(f"ip:{client_ip}")
        forgot_limiter.check(f"email:{payload.email}")

        if not settings.is_resend_configured:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Password reset email service (Resend) is not configured on the backend.",
            )

        generic_response = MessageResponse(
            message="If an account exists for that email, a password reset link has been sent."
        )

        recipient_email = ""
        recipient_name = ""
        raw_token = ""

        with db_session(app.state.session_factory) as db:
            user = db.scalar(
                select(User).where(
                    User.email == payload.email,
                    User.is_active.is_(True),
                )
            )
            if not user:
                return generic_response

            raw_token = generate_opaque_token()
            token_hash = hash_token(raw_token)
            now = _utcnow()
            expires_at = now + timedelta(minutes=settings.reset_token_ttl_minutes)

            db.execute(
                update(PasswordResetToken)
                .where(
                    PasswordResetToken.user_id == user.id,
                    PasswordResetToken.used_at.is_(None),
                )
                .values(used_at=now)
            )
            db.add(
                PasswordResetToken(
                    id=str(uuid.uuid4()),
                    user_id=user.id,
                    token_hash=token_hash,
                    expires_at=expires_at,
                    used_at=None,
                    created_at=now,
                )
            )
            recipient_email = user.email
            recipient_name = user.full_name

        reset_url = f"{settings.frontend_url}/reset-password?token={raw_token}"

        try:
            await send_password_reset_email(
                api_key=settings.resend_api_key,
                email_from=settings.email_from,
                to_email=recipient_email,
                user_name=recipient_name,
                reset_url=reset_url,
                expires_minutes=settings.reset_token_ttl_minutes,
            )
        except EmailNotConfiguredError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Password reset email service (Resend) is not configured on the backend.",
            ) from exc
        except EmailDeliveryError as exc:
            logger.error("Password reset email delivery failed: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        return generic_response

    @app.post("/auth/reset-password", response_model=MessageResponse, tags=["auth"])
    def reset_password(
        request: Request,
        payload: ResetPasswordRequest,
        response: Response,
        settings: Settings = Depends(settings_dep),
    ) -> MessageResponse:
        client_ip = request.client.host if request.client else "unknown"
        reset_limiter.check(f"ip:{client_ip}")

        token_hash = hash_token(payload.token)
        now = _utcnow()

        with db_session(app.state.session_factory) as db:
            row = db.execute(
                select(PasswordResetToken, User)
                .join(User, User.id == PasswordResetToken.user_id)
                .where(PasswordResetToken.token_hash == token_hash)
            ).first()

            if not row:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This password reset link is invalid or has already been used.",
                )

            token_row, user = row
            if token_row.used_at is not None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This password reset link is invalid or has already been used.",
                )

            if _ensure_utc(token_row.expires_at) <= now:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This password reset link has expired. Please request a new one.",
                )

            if not user.is_active:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="This account is disabled.",
                )

            next_provider = (
                "both"
                if user.auth_provider in {"google", "both"}
                else "password"
            )
            user.password_hash = hash_password(payload.new_password)
            user.auth_provider = next_provider
            user.updated_at = now

            db.execute(
                update(PasswordResetToken)
                .where(
                    PasswordResetToken.user_id == user.id,
                    PasswordResetToken.used_at.is_(None),
                )
                .values(used_at=now)
            )
            db.execute(
                update(UserSession)
                .where(
                    UserSession.user_id == user.id,
                    UserSession.revoked_at.is_(None),
                )
                .values(revoked_at=now)
            )

        _clear_session_cookie(response, settings)
        return MessageResponse(
            message="Password updated successfully. Please sign in with your new password."
        )

    return app


app = create_app()
