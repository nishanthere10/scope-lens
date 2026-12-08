"""Postgres-only behaviour: engine, advisory lock, isolation and concurrency.

Everything here is skipped unless ``SCOPELENS_TEST_DATABASE_URL`` points at a
Postgres instance. The rest of the suite is dialect-agnostic and runs on both
engines; this file covers what only Postgres can show.
"""

import concurrent.futures

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, text

from api.audit import verify_chain
from api.db import get_engine, init_db
from api.main import app

pytestmark = pytest.mark.usefixtures("postgres_url")


def _sign_in(client, email="postgres@example.com") -> str:
    """Sign in with a magic link and return the bearer token."""
    requested = client.post("/auth/magic-link/request", json={"email": email})
    assert requested.status_code == 202
    debug_link = requested.json()["debug_link"]
    token = debug_link.split("token=")[1]
    verified = client.post("/auth/magic-link/verify", json={"token": token})
    assert verified.status_code == 200
    return verified.json()["access_token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_the_engine_really_is_postgres():
    assert get_engine().dialect.name == "postgresql"


def test_the_head_revision_is_recorded():
    init_db()
    with get_engine().connect() as conn:
        revision = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
    assert revision == "0001_initial"


def test_the_audit_payload_is_text_not_jsonb():
    """JSONB would reorder the keys and change the bytes the HMAC covers."""
    init_db()
    with get_engine().connect() as conn:
        data_type = conn.execute(
            text(
                """
                SELECT data_type FROM information_schema.columns
                WHERE table_schema = current_schema()
                  AND table_name = 'audit_log'
                  AND column_name = 'payload_json'
                """
            )
        ).scalar()
    assert data_type == "text"


def test_every_table_lives_in_the_test_schema():
    """The per-test schema is the isolation boundary, not a shared public one."""
    init_db()
    with get_engine().connect() as conn:
        current = conn.execute(text("SELECT current_schema()")).scalar()
        leaked = conn.execute(
            text(
                """
                SELECT count(*) FROM information_schema.tables
                WHERE table_schema = current_schema() AND table_name = 'audit_log'
                """
            )
        ).scalar()
    assert current.startswith("scopelens_test_")
    assert leaked == 1


def test_the_audit_writer_takes_a_postgres_advisory_lock():
    statements: list[str] = []
    engine = get_engine()

    def _record(conn, cursor, statement, parameters, context, executemany):
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", _record)
    try:
        with TestClient(app) as client:
            client.post("/analyse", json={"request_text": "lock check", "request_type": "website"})
    finally:
        event.remove(engine, "before_cursor_execute", _record)

    assert any("pg_advisory_xact_lock" in statement for statement in statements)


def test_concurrent_analyses_keep_one_unbroken_chain():
    """Eight parallel analyses must produce one chain, not eight forks."""
    with TestClient(app) as client:
        def analyse(index: int) -> int:
            response = client.post(
                "/analyse",
                json={"request_text": f"Build a modern website quickly. {index}", "request_type": "website"},
            )
            return response.status_code

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            statuses = list(pool.map(analyse, range(8)))

    assert statuses == [200] * 8
    with get_engine().connect() as conn:
        rows = conn.execute(text("SELECT seq FROM audit_log ORDER BY seq")).fetchall()
    assert [row[0] for row in rows] == list(range(1, 9))
    assert verify_chain() is True


def test_a_signed_in_project_round_trip_works_on_postgres():
    with TestClient(app) as client:
        token = _sign_in(client)
        created = client.post("/projects", json={"name": "Postgres project"}, headers=_auth(token))
        assert created.status_code == 201
        project_id = created.json()["id"]

        analysed = client.post(
            "/analyse", json={"request_text": "Build a modern website quickly.", "request_type": "website"}
        ).json()

        for expected_version in (1, 2):
            saved = client.post(
                f"/projects/{project_id}/analyses",
                json={
                    "request_text": "Build a modern website quickly.",
                    "request_type": "website",
                    "response_json": analysed,
                },
                headers=_auth(token),
            )
            assert saved.status_code == 201
            assert saved.json()["version"] == expected_version

        versions = client.get(f"/projects/{project_id}/analyses", headers=_auth(token))
        assert [item["version"] for item in versions.json()] == [1, 2]


def test_signing_in_twice_reuses_the_same_user_row():
    """The unique index on users.email is what stops a second account."""
    with TestClient(app) as client:
        first = client.post("/auth/magic-link/request", json={"email": "repeat@example.com"})
        first_token = first.json()["debug_link"].split("token=")[1]
        first_verified = client.post("/auth/magic-link/verify", json={"token": first_token})
        assert first_verified.status_code == 200

        second = client.post("/auth/magic-link/request", json={"email": "repeat@example.com"})
        second_token = second.json()["debug_link"].split("token=")[1]
        second_verified = client.post("/auth/magic-link/verify", json={"token": second_token})
        assert second_verified.status_code == 200

    with get_engine().connect() as conn:
        count = conn.execute(
            text("SELECT count(*) FROM users WHERE email = :email"), {"email": "repeat@example.com"}
        ).scalar()
    assert count == 1
