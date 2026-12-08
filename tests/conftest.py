"""Test fixtures: every test gets its own isolated database.

Two engines are supported, and the suite is expected to pass on both:

- **SQLite** (default): a throwaway file per test.
- **Postgres** (``SCOPELENS_TEST_DATABASE_URL`` set): a throwaway *schema*
  per test. The schema is carried in the connection URL through libpq's
  ``options`` setting, so the application code under test is exactly the code
  that runs in production - no test-only branch inside the app.

Run against Postgres with::

    SCOPELENS_TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:55432/scopelens pytest -q
"""

import os
import uuid

import pytest
from sqlalchemy import create_engine, text

from api.config import normalise_database_url

TEST_DATABASE_URL = normalise_database_url(os.getenv("SCOPELENS_TEST_DATABASE_URL", "").strip())


def _schema_url(url: str, schema: str) -> str:
    """Point a connection at one schema through libpq's ``options`` setting."""
    separator = "&" if "?" in url else "?"
    return f"{url}{separator}options=-csearch_path%3D{schema}"


@pytest.fixture(autouse=True)
def isolated_environment(tmp_path, monkeypatch):
    """Every test gets a throwaway database and no real model key."""
    monkeypatch.setenv("SCOPELENS_AUDIT_DB", str(tmp_path / "audit.db"))
    monkeypatch.setenv("SCOPELENS_HMAC_SECRET", "test-secret")
    monkeypatch.setenv("SCOPELENS_JWT_SECRET", "test-jwt-secret-long-enough-for-hs256-32b")
    monkeypatch.setenv("SCOPELENS_ENV", "development")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)

    if not TEST_DATABASE_URL:
        monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'scopelens.db'}")
        yield
        return

    schema = f"scopelens_test_{uuid.uuid4().hex[:12]}"
    admin = create_engine(TEST_DATABASE_URL, isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as conn:
            conn.execute(text(f'CREATE SCHEMA "{schema}"'))
        monkeypatch.setenv("DATABASE_URL", _schema_url(TEST_DATABASE_URL, schema))
        yield
    finally:
        # Release the application's connections before the schema disappears,
        # otherwise an open session can hold a lock on it.
        try:
            from api.db import get_engine

            get_engine().dispose()
        except Exception:  # pragma: no cover - best effort cleanup
            pass
        with admin.connect() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
        admin.dispose()


@pytest.fixture(autouse=True)
def clean_rate_limits():
    """The auth rate limiter is process-wide state; start every test clean."""
    from api.auth import reset_rate_limits

    reset_rate_limits()
    yield
    reset_rate_limits()


@pytest.fixture
def postgres_url() -> str:
    """The Postgres URL under test, or skip the test when there is none."""
    if not TEST_DATABASE_URL:
        pytest.skip("SCOPELENS_TEST_DATABASE_URL is not set (SQLite run)")
    return TEST_DATABASE_URL
