"""Database engine, session factory and schema bootstrap.

One ``DATABASE_URL`` drives the whole application: SQLite locally, Postgres in
production. Alembic is the only schema authority - ``init_db()`` upgrades the
database to ``head`` rather than creating tables ad hoc, so a fresh checkout
and a production instance always end up with the same schema.

The engine is rebuilt when the URL changes, which is what lets each test point
the app at its own throwaway database via ``monkeypatch.setenv``.
"""

import logging
import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from api.config import database_url, is_production
from api.db_models import Base

logger = logging.getLogger(__name__)

_engine: Engine | None = None
_engine_url: str | None = None
_session_factory: sessionmaker[Session] | None = None


def _build_engine(url: str) -> Engine:
    kwargs: dict[str, Any] = {"pool_pre_ping": True, "future": True}
    if url.startswith("sqlite"):
        # SQLite connections are bound to their creating thread; the app
        # serves requests from a thread pool, so the check must be relaxed.
        kwargs["connect_args"] = {"check_same_thread": False}
    else:
        kwargs["pool_size"] = int(os.getenv("SCOPELENS_DB_POOL_SIZE", "5"))
        kwargs["max_overflow"] = int(os.getenv("SCOPELENS_DB_MAX_OVERFLOW", "10"))
        # Managed Postgres closes idle connections after ~5 minutes.
        kwargs["pool_recycle"] = int(os.getenv("SCOPELENS_DB_POOL_RECYCLE", "280"))
    return create_engine(url, **kwargs)


def get_engine() -> Engine:
    global _engine, _engine_url, _session_factory
    url = database_url()
    if _engine is None or _engine_url != url:
        if _engine is not None:
            _engine.dispose()
        _engine = _build_engine(url)
        _engine_url = url
        _session_factory = sessionmaker(bind=_engine, autoflush=False, expire_on_commit=False)
        if url.startswith("sqlite"):
            _enable_sqlite_wal(_engine)
        logger.info("Database engine ready (%s)", _dialect_label(url))
    return _engine


def _dialect_label(url: str) -> str:
    return url.split("://", 1)[0]


def _enable_sqlite_wal(engine: Engine) -> None:
    """WAL keeps readers from blocking the writer (SQLite only)."""

    @event.listens_for(engine, "connect")
    def _set_pragma(dbapi_connection, _record):  # pragma: no cover - driver hook
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute("PRAGMA foreign_keys=ON")
        finally:
            cursor.close()


def get_session_factory() -> sessionmaker[Session]:
    get_engine()
    assert _session_factory is not None
    return _session_factory


@contextmanager
def session_scope() -> Iterator[Session]:
    """Transactional scope for code outside a request (audit writes, scripts)."""
    session = get_session_factory()()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


@contextmanager
def read_session() -> Iterator[Session]:
    """Read-only scope: rolls back instead of committing."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.rollback()
        session.close()


def get_db() -> Iterator[Session]:
    """FastAPI dependency yielding a request-scoped session.

    Routes commit explicitly, so a failure after a partial write must not
    leave the transaction open: an exception rolls it back.
    """
    session = get_session_factory()()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def _alembic_config() -> Any:
    """Build an Alembic config pointing at the repo's ``alembic/`` directory."""
    from alembic.config import Config

    root = Path(__file__).resolve().parent.parent
    config = Config(str(root / "alembic.ini"))
    config.set_main_option("script_location", str(root / "alembic"))
    # Alembic's env.py imports `api.*`, so the repo root must be importable.
    config.set_main_option("prepend_sys_path", str(root))
    return config


def init_db() -> None:
    """Bring the database up to ``alembic head``.

    Alembic is the only schema authority. ``create_all`` is used as a
    fallback solely for environments where the Alembic scripts are not
    present (a wheel install without the ``alembic/`` directory).

    In production a failed migration is fatal. A deployment that refuses to
    start is recoverable; one that quietly creates whatever tables are
    missing serves traffic against a schema nobody reviewed.
    """
    engine = get_engine()
    try:
        from alembic import command

        command.upgrade(_alembic_config(), "head")
        logger.info("Database migrated to head (%s)", _dialect_label(database_url()))
    except Exception:
        if is_production():
            logger.exception("Alembic upgrade failed; refusing to start")
            raise
        logger.exception("Alembic upgrade failed; falling back to create_all")
        Base.metadata.create_all(engine)
