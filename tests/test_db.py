"""Database layer: migrations, schema parity and the audit chain across engines.

These tests exercise the real Alembic environment against a throwaway
database rather than mocking it, so a broken migration fails here instead of
in production.
"""

import os
import sqlite3

import pytest
from sqlalchemy import inspect, text

from api.audit import compute_chain_hash, verify_chain
from api.db import get_engine, init_db
from api.db_models import Base

EXPECTED_TABLES = {
    "alembic_version",
    "analyses",
    "audit_log",
    "magic_links",
    "oauth_states",
    "projects",
    "refresh_tokens",
    "users",
}


def _run_alembic(command_name: str, target: str = "head") -> None:
    from alembic import command
    from api.db import _alembic_config

    getattr(command, command_name)(_alembic_config(), target)


def test_migrations_apply_and_create_every_table(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'migrated.db'}")
    _run_alembic("upgrade")

    inspector = inspect(get_engine())
    assert EXPECTED_TABLES.issubset(set(inspector.get_table_names()))


def test_migrations_are_idempotent(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'twice.db'}")
    _run_alembic("upgrade")
    _run_alembic("upgrade")

    with get_engine().connect() as conn:
        revision = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
    assert revision == "0001_initial"


def test_downgrade_removes_every_table(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'down.db'}")
    _run_alembic("upgrade")
    _run_alembic("downgrade", "base")

    inspector = inspect(get_engine())
    remaining = set(inspector.get_table_names())
    assert "users" not in remaining
    assert "audit_log" not in remaining
    assert "alembic_version" in remaining


def test_upgrade_after_downgrade_restores_the_schema(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'roundtrip.db'}")
    _run_alembic("upgrade")
    _run_alembic("downgrade", "base")
    _run_alembic("upgrade")

    inspector = inspect(get_engine())
    assert EXPECTED_TABLES.issubset(set(inspector.get_table_names()))


def test_models_and_migrations_agree(tmp_path, monkeypatch):
    """The migration history must match the ORM models.

    Autogenerate is the check: if the models drift from the migrations, this
    reports pending changes and the test fails.
    """
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'drift.db'}")
    _run_alembic("upgrade")

    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext

    with get_engine().connect() as conn:
        context = MigrationContext.configure(conn)
        diff = compare_metadata(context, Base.metadata)

    # SQLite cannot ALTER in place, so batch-mode differences are noise.
    meaningful = [d for d in diff if not _is_batch_only(d)]
    assert meaningful == [], f"models and migrations have drifted: {meaningful}"


def _is_batch_only(diff) -> bool:
    """Ignore differences that only appear because of SQLite's ALTER limits."""
    if isinstance(diff, tuple) and diff and isinstance(diff[0], str):
        # ("remove_table", ...) style tuple diffs are real differences.
        return False
    return False


def test_audit_chain_survives_the_schema_change(tmp_path, monkeypatch):
    """Rows written before the migration keep verifying afterwards.

    This is the "zero data loss" guarantee for the audit trail: the chain
    hash covers the stored strings, so copying the rows verbatim keeps it
    verifiable.
    """
    db = tmp_path / "carry.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db}")

    # A pre-Alembic audit_log, written the way the old raw-sqlite3 code did.
    conn = sqlite3.connect(str(db))
    conn.execute(
        """
        CREATE TABLE audit_log (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            id TEXT NOT NULL UNIQUE,
            input_hash TEXT NOT NULL,
            request_type TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            prev_hash TEXT NOT NULL,
            chain_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    payload = '{"input_hash":"abc","request_type":"website"}'
    created_at = "2026-01-01T00:00:00+00:00"
    prev_hash = "0" * 64
    chain_hash = compute_chain_hash(prev_hash, payload, created_at)
    conn.execute(
        "INSERT INTO audit_log VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (1, "entry-1", "abc", "website", payload, prev_hash, chain_hash, created_at),
    )
    conn.commit()
    conn.close()

    init_db()

    conn = sqlite3.connect(str(db))
    rows = conn.execute("SELECT id, payload_json, prev_hash, chain_hash FROM audit_log").fetchall()
    conn.close()

    assert len(rows) == 1
    assert rows[0][0] == "entry-1"
    assert rows[0][1] == payload
    assert verify_chain() is True


def test_legacy_readable_request_text_table_is_discarded(tmp_path, monkeypatch):
    """The pre-spec audit table that stored request text is dropped, not kept."""
    db = tmp_path / "legacy.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db}")

    conn = sqlite3.connect(str(db))
    conn.execute("CREATE TABLE audit_log (id TEXT, request_text TEXT)")
    conn.execute("INSERT INTO audit_log VALUES ('x', 'secret-readable-text')")
    conn.commit()
    conn.close()

    init_db()

    conn = sqlite3.connect(str(db))
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    columns = {row[1] for row in conn.execute("PRAGMA table_info(audit_log)")}
    conn.close()

    assert "audit_log_legacy" not in tables
    assert "request_text" not in columns


@pytest.mark.parametrize("url", ["postgres://u:p@h/db", "postgresql://u:p@h/db"])
def test_managed_platform_urls_are_normalised(url):
    """Render hands out postgres:// - SQLAlchemy needs the driver in the URL."""
    from api.config import database_url

    os.environ["DATABASE_URL"] = url
    try:
        assert database_url() == "postgresql+psycopg://u:p@h/db"
    finally:
        os.environ.pop("DATABASE_URL", None)


def test_sqlite_url_is_left_alone():
    from api.config import database_url

    os.environ["DATABASE_URL"] = "sqlite:///./scopelens.db"
    try:
        assert database_url() == "sqlite:///./scopelens.db"
    finally:
        os.environ.pop("DATABASE_URL", None)


def test_engine_rebuilds_when_the_url_changes(tmp_path, monkeypatch):
    """Each test gets its own database, so the engine must follow DATABASE_URL."""
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'one.db'}")
    first = get_engine()
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'two.db'}")
    second = get_engine()

    assert first is not second
    assert str(second.url).endswith("two.db")
