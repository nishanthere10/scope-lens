"""Audit log: HMAC chain integrity and no readable request text."""

import sqlite3

from fastapi.testclient import TestClient

from api.audit import init_db, verify_chain
from api.main import app

REQUEST = "Build a modern website quickly."


def _db_path(tmp_path):
    """The SQLite file the application is using for this test.

    The audit log now lives in the application database rather than a
    dedicated audit.db file, but the tests still poke at it with raw sqlite3
    so that tampering is not fought by the ORM.
    """
    return str(tmp_path / "scopelens.db")


def _analyse_twice():
    with TestClient(app) as client:
        client.post("/analyse", json={"request_text": REQUEST, "request_type": "website"})
        client.post("/analyse", json={"request_text": "5-page site by March", "request_type": "website"})


def test_chain_verifies_after_multiple_runs(tmp_path, monkeypatch):
    _analyse_twice()
    assert verify_chain() is True


def test_request_text_is_not_stored(tmp_path, monkeypatch):
    _analyse_twice()
    conn = sqlite3.connect(_db_path(tmp_path))
    rows = conn.execute("SELECT payload_json FROM audit_log").fetchall()
    conn.close()
    assert rows
    assert all(REQUEST not in row[0] for row in rows)


def test_tampering_breaks_the_chain(tmp_path, monkeypatch):
    _analyse_twice()
    conn = sqlite3.connect(_db_path(tmp_path))
    conn.execute("UPDATE audit_log SET payload_json = replace(payload_json, 'website', 'websitf') WHERE seq = 1")
    conn.commit()
    conn.close()
    assert verify_chain() is False


def test_legacy_request_text_table_is_dropped(tmp_path, monkeypatch):
    db = _db_path(tmp_path)
    conn = sqlite3.connect(db)
    conn.execute("CREATE TABLE audit_log (id TEXT, request_text TEXT)")
    conn.execute("INSERT INTO audit_log VALUES ('x', 'secret-readable-text')")
    conn.commit()
    conn.close()

    init_db()

    conn = sqlite3.connect(db)
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    columns = {row[1] for row in conn.execute("PRAGMA table_info(audit_log)")}
    conn.close()
    assert "audit_log_legacy" not in tables
    assert "request_text" not in columns


def test_reordering_breaks_the_chain(tmp_path, monkeypatch):
    _analyse_twice()
    conn = sqlite3.connect(_db_path(tmp_path))
    conn.execute("UPDATE audit_log SET prev_hash = ? WHERE seq = 2", ("f" * 64,))
    conn.commit()
    conn.close()
    assert verify_chain() is False
