"""Projects, saved analyses and version history.

The ownership tests are the point of this file: two signed-in users must
never see each other's work, and a foreign project id must look missing
rather than forbidden.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from api.db import session_scope
from api.db_models import Analysis, Project, User
from api.main import app

RESPONSE = {
    "points": [],
    "slots": [
        {
            "id": "deliverables",
            "name": "Deliverables",
            "status": "Confirmed",
            "quote": "website",
            "explanation": "",
            "question": None,
            "blocker": True,
            "rank": 1,
            "category": "scope",
            "quote_start": 0,
            "quote_end": 7,
            "source": "rule",
        }
    ],
    "completeness": {
        "score": 20.0,
        "confirmed_blockers": 1,
        "total_blockers": 5,
        "confirmed_scope": 1,
        "total_scope": 5,
        "confirmed_deadline": 0,
        "total_deadline": 1,
        "confirmed_style": 0,
        "total_style": 1,
        "confirmed_content": 0,
        "total_content": 2,
        "confirmed_budget": 0,
        "total_budget": 1,
    },
    "brief": [{"title": "Scope", "content": "- **Deliverables** - website"}],
    "checklist": [{"text": "Deliverables: website", "done": False}],
    "questions": [{"text": "Which pages?", "slot_id": "pages", "rank": 2}],
    "lexicon_flags": [],
    "audit_id": "audit-1",
    "note": None,
}


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def _sign_in(client, email="owner@example.com"):
    """Sign in with a magic link and return the bearer token."""
    requested = client.post("/auth/magic-link/request", json={"email": email})
    assert requested.status_code == 202
    debug_link = requested.json()["debug_link"]
    token = debug_link.split("token=")[1]
    verified = client.post("/auth/magic-link/verify", json={"token": token})
    assert verified.status_code == 200
    return verified.json()["access_token"]


@pytest.fixture
def owner(client):
    return _sign_in(client, "owner@example.com")


@pytest.fixture
def other(client):
    return _sign_in(client, "other@example.com")


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _create_project(client, token, name="Acme rebrand"):
    response = client.post("/projects", json={"name": name}, headers=_auth(token))
    assert response.status_code == 201
    return response.json()


def _save_analysis(client, token, project_id, request_text="Build a modern website quickly."):
    response = client.post(
        f"/projects/{project_id}/analyses",
        json={"request_text": request_text, "request_type": "website", "response_json": RESPONSE},
        headers=_auth(token),
    )
    assert response.status_code == 201
    return response.json()


# ---------------------------------------------------------------------------
# Project CRUD
# ---------------------------------------------------------------------------


class TestProjectCrud:
    def test_create_and_read(self, client, owner):
        created = _create_project(client, owner)
        assert created["name"] == "Acme rebrand"
        assert created["analysis_count"] == 0
        assert created["latest_version"] is None

        fetched = client.get(f"/projects/{created['id']}", headers=_auth(owner))
        assert fetched.status_code == 200
        assert fetched.json()["name"] == "Acme rebrand"
        assert fetched.json()["analyses"] == []

    def test_list_projects(self, client, owner):
        _create_project(client, owner, "First")
        _create_project(client, owner, "Second")
        listed = client.get("/projects", headers=_auth(owner))
        assert listed.status_code == 200
        assert {item["name"] for item in listed.json()} == {"First", "Second"}

    def test_rename(self, client, owner):
        project = _create_project(client, owner)
        renamed = client.patch(f"/projects/{project['id']}", json={"name": "Acme phase two"}, headers=_auth(owner))
        assert renamed.status_code == 200
        assert renamed.json()["name"] == "Acme phase two"

    def test_delete(self, client, owner):
        project = _create_project(client, owner)
        assert client.delete(f"/projects/{project['id']}", headers=_auth(owner)).status_code == 204
        assert client.get(f"/projects/{project['id']}", headers=_auth(owner)).status_code == 404

    def test_delete_removes_the_analyses_too(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"])
        client.delete(f"/projects/{project['id']}", headers=_auth(owner))
        with session_scope() as session:
            assert session.execute(select(Analysis)).scalars().all() == []

    def test_search_by_name(self, client, owner):
        _create_project(client, owner, "Acme rebrand")
        _create_project(client, owner, "Globex website")
        found = client.get("/projects", params={"q": "acme"}, headers=_auth(owner))
        assert [item["name"] for item in found.json()] == ["Acme rebrand"]

    def test_search_with_no_match_returns_an_empty_list(self, client, owner):
        _create_project(client, owner)
        found = client.get("/projects", params={"q": "nothing-matches"}, headers=_auth(owner))
        assert found.status_code == 200
        assert found.json() == []

    def test_a_blank_name_is_rejected(self, client, owner):
        response = client.post("/projects", json={"name": "   "}, headers=_auth(owner))
        assert response.status_code == 422

    def test_every_project_endpoint_needs_a_token(self, client, owner):
        project = _create_project(client, owner)
        assert client.get("/projects").status_code == 401
        assert client.post("/projects", json={"name": "x"}).status_code == 401
        assert client.get(f"/projects/{project['id']}").status_code == 401
        assert client.patch(f"/projects/{project['id']}", json={"name": "x"}).status_code == 401
        assert client.delete(f"/projects/{project['id']}").status_code == 401


# ---------------------------------------------------------------------------
# Ownership
# ---------------------------------------------------------------------------


class TestOwnership:
    def test_another_user_cannot_read_a_project(self, client, owner, other):
        project = _create_project(client, owner)
        response = client.get(f"/projects/{project['id']}", headers=_auth(other))
        assert response.status_code == 404

    def test_another_user_cannot_rename_a_project(self, client, owner, other):
        project = _create_project(client, owner)
        response = client.patch(f"/projects/{project['id']}", json={"name": "stolen"}, headers=_auth(other))
        assert response.status_code == 404
        assert client.get(f"/projects/{project['id']}", headers=_auth(owner)).json()["name"] == "Acme rebrand"

    def test_another_user_cannot_delete_a_project(self, client, owner, other):
        project = _create_project(client, owner)
        assert client.delete(f"/projects/{project['id']}", headers=_auth(other)).status_code == 404
        assert client.get(f"/projects/{project['id']}", headers=_auth(owner)).status_code == 200

    def test_another_user_cannot_save_into_a_project(self, client, owner, other):
        project = _create_project(client, owner)
        response = client.post(
            f"/projects/{project['id']}/analyses",
            json={"request_text": "sneaky", "request_type": "website", "response_json": RESPONSE},
            headers=_auth(other),
        )
        assert response.status_code == 404

    def test_another_user_cannot_duplicate_a_project(self, client, owner, other):
        project = _create_project(client, owner)
        assert client.post(f"/projects/{project['id']}/duplicate", headers=_auth(other)).status_code == 404

    def test_another_user_cannot_restore_a_version(self, client, owner, other):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"])
        response = client.post(
            f"/projects/{project['id']}/analyses/1/restore",
            headers=_auth(other),
        )
        assert response.status_code == 404

    def test_the_project_list_only_shows_your_own(self, client, owner, other):
        _create_project(client, owner, "Mine")
        _create_project(client, other, "Theirs")
        listed = client.get("/projects", headers=_auth(owner))
        assert [item["name"] for item in listed.json()] == ["Mine"]

    def test_a_foreign_project_is_reported_as_missing_not_forbidden(self, client, owner, other):
        project = _create_project(client, owner)
        response = client.get(f"/projects/{project['id']}", headers=_auth(other))
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()


# ---------------------------------------------------------------------------
# Analyses
# ---------------------------------------------------------------------------


class TestAnalyses:
    def test_saving_an_analysis_returns_version_one(self, client, owner):
        project = _create_project(client, owner)
        analysis = _save_analysis(client, owner, project["id"])
        assert analysis["version"] == 1
        assert analysis["request_text"] == "Build a modern website quickly."
        assert analysis["response_json"]["audit_id"] == "audit-1"

    def test_versions_increment(self, client, owner):
        project = _create_project(client, owner)
        assert _save_analysis(client, owner, project["id"], "first")["version"] == 1
        assert _save_analysis(client, owner, project["id"], "second")["version"] == 2
        assert _save_analysis(client, owner, project["id"], "third")["version"] == 3

    def test_the_project_summary_counts_the_analyses(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        _save_analysis(client, owner, project["id"], "second")
        refreshed = client.get(f"/projects/{project['id']}", headers=_auth(owner)).json()
        assert refreshed["analysis_count"] == 2
        assert refreshed["latest_version"] == 2

    def test_the_analysis_list_is_ordered_by_version(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        _save_analysis(client, owner, project["id"], "second")
        listed = client.get(f"/projects/{project['id']}/analyses", headers=_auth(owner))
        assert [item["version"] for item in listed.json()] == [1, 2]

    def test_a_malformed_response_is_rejected(self, client, owner):
        project = _create_project(client, owner)
        response = client.post(
            f"/projects/{project['id']}/analyses",
            json={"request_text": "hello", "request_type": "website", "response_json": {"nope": True}},
            headers=_auth(owner),
        )
        assert response.status_code == 422

    def test_a_blank_request_is_rejected(self, client, owner):
        project = _create_project(client, owner)
        response = client.post(
            f"/projects/{project['id']}/analyses",
            json={"request_text": "  ", "request_type": "website", "response_json": RESPONSE},
            headers=_auth(owner),
        )
        assert response.status_code == 422


# ---------------------------------------------------------------------------
# Version history
# ---------------------------------------------------------------------------


class TestVersionHistory:
    def test_fetch_one_version(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        _save_analysis(client, owner, project["id"], "second")
        fetched = client.get(f"/projects/{project['id']}/analyses/1", headers=_auth(owner))
        assert fetched.status_code == 200
        assert fetched.json()["request_text"] == "first"

    def test_an_unknown_version_is_404(self, client, owner):
        project = _create_project(client, owner)
        assert client.get(f"/projects/{project['id']}/analyses/7", headers=_auth(owner)).status_code == 404

    def test_restore_creates_a_new_head(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        _save_analysis(client, owner, project["id"], "second")

        restored = client.post(f"/projects/{project['id']}/analyses/1/restore", headers=_auth(owner))
        assert restored.status_code == 201
        assert restored.json()["version"] == 3
        assert restored.json()["request_text"] == "first"

    def test_restore_keeps_the_old_version(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        client.post(f"/projects/{project['id']}/analyses/1/restore", headers=_auth(owner))

        listed = client.get(f"/projects/{project['id']}/analyses", headers=_auth(owner)).json()
        assert [(item["version"], item["request_text"]) for item in listed] == [
            (1, "first"),
            (2, "first"),
        ]

    def test_restore_preserves_the_response(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        restored = client.post(f"/projects/{project['id']}/analyses/1/restore", headers=_auth(owner)).json()
        assert restored["response_json"]["audit_id"] == "audit-1"


# ---------------------------------------------------------------------------
# Duplicate
# ---------------------------------------------------------------------------


class TestDuplicate:
    def test_duplicate_copies_the_project_and_its_versions(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"], "first")
        _save_analysis(client, owner, project["id"], "second")

        copy = client.post(f"/projects/{project['id']}/duplicate", headers=_auth(owner))
        assert copy.status_code == 201
        body = copy.json()
        assert body["id"] != project["id"]
        assert body["name"] == "Acme rebrand (copy)"
        assert body["analysis_count"] == 2
        assert [item["version"] for item in body["analyses"]] == [1, 2]
        assert body["analyses"][0]["request_text"] == "first"

    def test_the_copy_belongs_to_the_same_user(self, client, owner, other):
        project = _create_project(client, owner)
        copy = client.post(f"/projects/{project['id']}/duplicate", headers=_auth(owner)).json()
        assert client.get(f"/projects/{copy['id']}", headers=_auth(other)).status_code == 404

    def test_duplicating_an_empty_project_works(self, client, owner):
        project = _create_project(client, owner)
        copy = client.post(f"/projects/{project['id']}/duplicate", headers=_auth(owner))
        assert copy.status_code == 201
        assert copy.json()["analysis_count"] == 0


# ---------------------------------------------------------------------------
# Persistence
# ---------------------------------------------------------------------------


class TestPersistence:
    def test_a_project_belongs_to_its_owner_in_the_database(self, client, owner):
        project = _create_project(client, owner)
        with session_scope() as session:
            record = session.execute(select(Project).where(Project.id == project["id"])).scalar_one()
            user = session.execute(select(User).where(User.email == "owner@example.com")).scalar_one()
            assert record.user_id == user.id

    def test_the_stored_response_is_readable_json(self, client, owner):
        project = _create_project(client, owner)
        _save_analysis(client, owner, project["id"])
        with session_scope() as session:
            record = session.execute(select(Analysis).where(Analysis.project_id == project["id"])).scalar_one()
            assert '"audit_id":"audit-1"' in record.response_json
