"""SQLAlchemy database engine, strict TiDB Cloud TLS verification, pooling, and session helpers."""

from __future__ import annotations

import ssl
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

import certifi
from sqlalchemy import Engine, create_engine, event, text
from sqlalchemy.orm import Session, sessionmaker

from .config import Settings
from .models import Base


def build_tidb_ssl_context(custom_ca: str) -> ssl.SSLContext:
    """
    Creates an SSLContext enforcing TLS certificate and hostname verification
    for TiDB Cloud Starter (using backend/certs/tidb-ca.pem or certifi fallback).
    """
    ca_path = custom_ca.strip() if custom_ca else ""
    if ca_path:
        if not Path(ca_path).is_file():
            raise FileNotFoundError(f"TiDB TLS CA certificate not found at: {ca_path}")
    else:
        ca_path = certifi.where()

    ctx = ssl.create_default_context(cafile=ca_path)
    ctx.verify_mode = ssl.CERT_REQUIRED
    ctx.check_hostname = True
    return ctx


def build_engine(settings: Settings) -> Engine:
    """
    Creates a SQLAlchemy Engine configured for TiDB Cloud Starter (MySQL+PyMySQL
    with strict TLS certificate + hostname verification and connection pooling)
    or local SQLite fallback when TIDB is not yet configured.
    """
    url = settings.effective_database_url

    if url.startswith("mysql"):
        ssl_context = build_tidb_ssl_context(settings.tidb_ssl_ca)
        return create_engine(
            url,
            pool_pre_ping=True,
            pool_size=settings.db_pool_size,
            max_overflow=settings.db_max_overflow,
            pool_recycle=settings.db_pool_recycle,
            connect_args={
                "ssl": ssl_context,
                "charset": "utf8mb4",
            },
        )

    # Local SQLite fallback (used only in local tests or when TIDB is unset)
    settings.database_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        url,
        connect_args={"check_same_thread": False},
        pool_pre_ping=True,
    )

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fk(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.close()

    return engine


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )


def init_db(engine: Engine) -> None:
    """Creates tables if they do not exist (Alembic handles versioned schema migrations)."""
    Base.metadata.create_all(bind=engine)


def check_db_connection(engine: Engine) -> bool:
    """Verifies database connectivity using a lightweight SELECT 1 probe."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


@contextmanager
def db_session(session_factory: sessionmaker[Session]) -> Iterator[Session]:
    """Transactional session scope with automatic commit, rollback, and cleanup."""
    session = session_factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
