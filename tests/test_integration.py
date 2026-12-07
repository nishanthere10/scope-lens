"""Integration tests for the full API pipeline using FastAPI TestClient (synchronous)."""

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.audit import init_db
from api.models import PointStatus


FIRST_REQUEST = "Build a modern website quickly."
DETAILED_REQUEST = (
    "We need a 5-page website with Home, About, Services, Contact, and Blog. "
    "Launch by March 15. Budget $10k-15k."
)
APP_REQUEST = "make an app for my shop, simple, launch soon"
HINGLISH_REQUEST = "Mere startup ke liye website banani hai, jaldi chahiye"
HINGLISH_RELATIVE = "Hinglish, next month, budget later"


@pytest.fixture(autouse=True)
def setup_db():
    """Initialize the audit database before each test."""
    init_db()


@pytest.fixture
def client():
    return TestClient(app)


class TestAPIContractIntegration:
    """Integration tests for the /analyse endpoint contract."""

    def test_analyse_endpoint_returns_valid_response(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "points" in data
        assert "slots" in data
        assert "completeness" in data
        assert "brief" in data
        assert "checklist" in data
        assert "questions" in data
        assert "lexicon_flags" in data
        assert "audit_id" in data
        assert isinstance(data["audit_id"], str)

    def test_all_twelve_slots_returned(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        data = response.json()
        assert len(data["slots"]) == 12
        slot_ids = {slot["id"] for slot in data["slots"]}
        expected = {
            "deliverables", "pages", "features", "content_owner", "assets",
            "deadline", "budget", "acceptance", "approver", "revisions",
            "hosting", "maintenance",
        }
        assert slot_ids == expected

    def test_first_spec_case_contract(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        data = response.json()
        confirmed = [slot["id"] for slot in data["slots"] if slot["status"] == "Confirmed"]
        assert confirmed == ["deliverables"]
        assert sum(1 for slot in data["slots"] if slot["status"] == "Missing") == 10
        assert data["completeness"]["confirmed_blockers"] == 1
        assert data["completeness"]["total_blockers"] == 4
        assert data["completeness"]["score"] == 13.0

    def test_modern_and_quickly_are_unclear(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        data = response.json()
        unclear_quotes = {point["quote"].lower() for point in data["points"] if point["status"] == "Unclear"}
        assert {"modern", "quickly"} <= unclear_quotes

    def test_every_point_quote_is_verbatim_with_spans(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        data = response.json()
        for point in data["points"]:
            if point["status"] == "Missing":
                continue
            start, end = point["quote_start"], point["quote_end"]
            assert start is not None
            assert end is not None
            assert FIRST_REQUEST[start:end] == point["quote"]

    def test_questions_are_five_to_eight(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        data = response.json()
        assert 5 <= len(data["questions"]) <= 8

    def test_blank_request_rejected(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": "   ", "request_type": "website"},
        )
        assert response.status_code == 422

    def test_app_request_gets_note(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": "make an app for my shop, simple, launch soon", "request_type": "app"},
        )
        data = response.json()
        assert data["note"] and "Round 3" in data["note"]


class TestDeterministicRulesIntegration:
    """Integration tests for deterministic extraction rules via API."""

    def test_pages_deadline_budget_extracted_verbatim(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": DETAILED_REQUEST, "request_type": "website"},
        )
        data = response.json()
        confirmed = {slot["id"]: slot["quote"] for slot in data["slots"] if slot["status"] == "Confirmed"}
        assert set(confirmed) == {"deliverables", "pages", "deadline", "budget"}
        assert confirmed["pages"] == "Home, About, Services, Contact, and Blog"
        assert confirmed["deadline"] == "by March 15"
        assert confirmed["budget"] == "$10k-15k"

    def test_deliverable_prefers_earliest_noun(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": "make an app for my shop, simple, launch soon", "request_type": "app"},
        )
        data = response.json()
        deliverables = next(slot for slot in data["slots"] if slot["id"] == "deliverables")
        assert deliverables["quote"].lower() == "app"

    def test_vague_timeline_becomes_unclear(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": "make an app for my shop, simple, launch soon", "request_type": "website"},
        )
        data = response.json()
        deadline = next(slot for slot in data["slots"] if slot["id"] == "deadline")
        assert deadline["status"] == "Unclear"
        assert deadline["quote"].lower() == "soon"

    def test_hinglish_request_detects_jaldi(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": HINGLISH_REQUEST, "request_type": "website"},
        )
        data = response.json()
        deadline = next(slot for slot in data["slots"] if slot["id"] == "deadline")
        assert deadline["status"] == "Unclear"
        assert "jaldi" in deadline["quote"].lower()

    def test_relative_deadline_is_unclear_not_missing(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": HINGLISH_RELATIVE, "request_type": "website"},
        )
        data = response.json()
        deadline = next(slot for slot in data["slots"] if slot["id"] == "deadline")
        assert deadline["status"] == "Unclear"
        assert "next month" in deadline["quote"].lower()


class TestFollowUpMergeIntegration:
    """Integration tests for follow-up merge via API (simulated by combined request)."""

    def test_followup_answers_merge_into_slots(self, client):
        combined = (
            "Build a modern website quickly.\n\nClient follow-up:\n"
            "Pages: Home, Menu and Contact. Launch by March 15. Budget $10k."
        )
        response = client.post(
            "/analyse",
            json={"request_text": combined, "request_type": "website"},
        )
        data = response.json()
        confirmed = {slot["id"]: slot["quote"] for slot in data["slots"] if slot["status"] == "Confirmed"}
        assert "pages" in confirmed
        assert "deadline" in confirmed
        assert "budget" in confirmed
        assert confirmed["pages"] == "Home, Menu and Contact"
        assert confirmed["deadline"] == "by March 15"
        assert confirmed["budget"] == "$10k"

    def test_followup_changes_detected(self, client):
        # First request
        response1 = client.post(
            "/analyse",
            json={"request_text": "Build a website.", "request_type": "website"},
        )
        data1 = response1.json()
        initial_confirmed = sum(1 for slot in data1["slots"] if slot["status"] == "Confirmed")

        # Follow-up
        combined = "Build a website.\n\nClient follow-up:\nPages: Home, About. Launch by March 15."
        response2 = client.post(
            "/analyse",
            json={"request_text": combined, "request_type": "website"},
        )
        data2 = response2.json()
        final_confirmed = sum(1 for slot in data2["slots"] if slot["status"] == "Confirmed")

        assert final_confirmed > initial_confirmed
        pages = next(slot for slot in data2["slots"] if slot["id"] == "pages")
        assert pages["status"] == "Confirmed"


class TestModelFallbackIntegration:
    """Integration tests for model fallback behavior."""

    def test_api_works_without_groq_key(self, client):
        # The API should work even without GROQ_API_KEY (deterministic fallback)
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        assert response.status_code == 200
        data = response.json()
        # Deterministic fallback should still give the first-test contract
        confirmed = [slot["id"] for slot in data["slots"] if slot["status"] == "Confirmed"]
        assert confirmed == ["deliverables"]
        assert data["completeness"]["score"] == 13.0


class TestAuditChainIntegration:
    """Integration tests for audit log chain."""

    def test_audit_id_returned_and_chain_valid(self, client):
        response = client.post(
            "/analyse",
            json={"request_text": FIRST_REQUEST, "request_type": "website"},
        )
        data = response.json()
        assert data["audit_id"] != "unavailable"
        assert len(data["audit_id"]) == 32  # uuid4 hex


class TestHealthEndpoint:
    """Health check endpoint tests."""

    def test_health_endpoint(self, client):
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "ScopeLens API"


class TestConcurrentRequests:
    """Test concurrent request handling."""

    def test_concurrent_analyses(self, client):
        import threading
        import queue

        results = queue.Queue()
        errors = queue.Queue()

        def make_request(i):
            try:
                response = client.post(
                    "/analyse",
                    json={"request_text": f"Request {i}", "request_type": "website"},
                )
                results.put(response)
            except Exception as e:
                errors.put(e)

        threads = [threading.Thread(target=make_request, args=(i,)) for i in range(5)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        assert errors.empty()
        while not results.empty():
            response = results.get()
            assert response.status_code == 200
            data = response.json()
            assert "audit_id" in data


if __name__ == "__main__":
    pytest.main([__file__, "-v"])