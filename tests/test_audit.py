"""Audit log: HMAC chain integrity and no readable request text."""

from fastapi.testclient import TestClient
from sqlalchemy import text

from api.audit import init_db, verify_chain
from api.db import get_engine
from api.main import app

REQUEST = "Build a modern website quickly."


def _analyse_twice():
    with TestClient(app) as client:
        client.post("/analyse", json={"request_text": REQUEST, "request_type": "website"})
        client.post("/analyse", json={"request_text": "5-page site by March", "request_type": "website"})


def test_chain_verifies_after_multiple_runs(tmp_path, monkeypatch):
    _analyse_twice()
    assert verify_chain() is True


def test_request_text_is_not_stored(tmp_path, monkeypatch):
    _analyse_twice()
    with get_engine().connect() as conn:
        rows = conn.execute(text("SELECT payload_json FROM audit_log")).fetchall()
    assert rows
    assert all(REQUEST not in row[0] for row in rows)


def test_tampering_breaks_the_chain(tmp_path, monkeypatch):
    _analyse_twice()
    with get_engine().begin() as conn:
        conn.execute(
            text("UPDATE audit_log SET payload_json = replace(payload_json, 'website', 'websitf') WHERE seq = 1")
        )
    assert verify_chain() is False


def test_legacy_request_text_table_is_dropped(tmp_path, monkeypatch):
    with get_engine().begin() as conn:
        conn.execute(text("CREATE TABLE audit_log (id TEXT, request_text TEXT)"))
        conn.execute(
            text("INSERT INTO audit_log (id, request_text) VALUES (:id, :request_text)"),
            {"id": "x", "request_text": "secret-readable-text"},
        )

    init_db()

    from sqlalchemy import inspect

    inspector = inspect(get_engine())
    tables = set(inspector.get_table_names())
    columns = {col["name"] for col in inspector.get_columns("audit_log")}
    assert "audit_log_legacy" not in tables
    assert "request_text" not in columns


def test_reordering_breaks_the_chain(tmp_path, monkeypatch):
    _analyse_twice()
    with get_engine().begin() as conn:
        conn.execute(text("UPDATE audit_log SET prev_hash = :hash WHERE seq = 2"), {"hash": "f" * 64})
    assert verify_chain() is False
