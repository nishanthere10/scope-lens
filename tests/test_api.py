"""End-to-end API tests through FastAPI (no real model call)."""

from fastapi.testclient import TestClient

from api.agent import run_analysis
from api.main import app
from api.models import AnalyzeRequest, PointStatus
import api.agent as agent_module

FIRST_REQUEST = "Build a modern website quickly."


class FakeClient:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = 0

    def complete(self, prompt: str) -> str:
        self.calls += 1
        return self.replies.pop(0)


def _post(text: str, request_type: str = "website"):
    with TestClient(app) as client:
        return client.post("/analyse", json={"request_text": text, "request_type": request_type})


class TestFirstSpecCase:
    def test_one_of_twelve_confirmed(self):
        data = _post(FIRST_REQUEST).json()
        confirmed = [slot["id"] for slot in data["slots"] if slot["status"] == "Confirmed"]
        assert confirmed == ["deliverables"]
        assert sum(1 for slot in data["slots"] if slot["status"] == "Missing") == 10
        assert data["completeness"]["confirmed_blockers"] == 1
        assert data["completeness"]["total_blockers"] == 4
        assert data["completeness"]["score"] == 13.0

    def test_modern_and_quickly_are_unclear(self):
        data = _post(FIRST_REQUEST).json()
        unclear = {point["quote"].lower() for point in data["points"]
                   if point["status"] == "Unclear"}
        assert {"modern", "quickly"} <= unclear

    def test_every_point_quote_is_verbatim_with_spans(self):
        data = _post(FIRST_REQUEST).json()
        for point in data["points"]:
            if point["status"] == "Missing":
                continue
            start, end = point["quote_start"], point["quote_end"]
            assert FIRST_REQUEST[start:end] == point["quote"]

    def test_questions_are_five_to_eight(self):
        data = _post(FIRST_REQUEST).json()
        assert 5 <= len(data["questions"]) <= 8

    def test_first_test_includes_the_style_question(self):
        data = _post(FIRST_REQUEST).json()
        questions = data["questions"]
        assert 5 <= len(questions) <= 8
        by_id = {question["slot_id"]: question for question in questions}
        assert "style" in by_id
        assert "modern" in by_id["style"]["text"]
        assert by_id["content_owner"]["rank"] < by_id["style"]["rank"]
        assert by_id["style"]["rank"] < by_id["budget"]["rank"]
        assert [question["rank"] for question in questions] == list(range(1, len(questions) + 1))
        assert len(by_id) == len(questions)


class TestApiContract:
    def test_all_twelve_slots_are_returned(self):
        data = _post(FIRST_REQUEST).json()
        assert len(data["slots"]) == 12

    def test_blank_request_is_rejected(self):
        assert _post("   ").status_code == 422

    def test_app_request_gets_a_note(self):
        data = _post("make an app for my shop, simple, launch soon", "app").json()
        assert data["note"] and "Round 3" in data["note"]

    def test_audit_id_is_returned(self):
        data = _post(FIRST_REQUEST).json()
        assert data["audit_id"] and data["audit_id"] != "unavailable"


class TestDeterministicRules:
    def test_pages_deadline_budget_are_extracted_verbatim(self):
        text = ("We need a 5-page website with Home, About, Services, Contact, and Blog. "
                "Launch by March 15. Budget $10k-15k.")
        data = _post(text).json()
        confirmed = {slot["id"]: slot["quote"] for slot in data["slots"]
                     if slot["status"] == "Confirmed"}
        assert set(confirmed) == {"deliverables", "pages", "deadline", "budget"}
        assert confirmed["pages"] == "Home, About, Services, Contact, and Blog"
        assert confirmed["deadline"] == "by March 15"
        assert confirmed["budget"] == "$10k-15k"

    def test_deliverable_prefers_the_earliest_noun(self):
        data = _post("make an app for my shop, simple, launch soon").json()
        deliverables = next(slot for slot in data["slots"] if slot["id"] == "deliverables")
        assert deliverables["quote"].lower() == "app"

    def test_vague_timeline_becomes_unclear(self):
        data = _post("make an app for my shop, simple, launch soon").json()
        deadline = next(slot for slot in data["slots"] if slot["id"] == "deadline")
        assert deadline["status"] == "Unclear"
        assert deadline["quote"].lower() == "soon"


class TestModelPath:
    def test_invalid_json_is_retried_once(self, monkeypatch):
        fake = FakeClient([
            "not json",
            '{"points": [{"slot_id": "pages", "status": "Confirmed", '
            '"quote": "website", "explanation": "ok"}]}',
        ])
        monkeypatch.setattr(agent_module, "get_client", lambda: fake)
        state = run_analysis(AnalyzeRequest(request_text=FIRST_REQUEST))
        assert fake.calls == 2
        assert any(point.slot_id == "pages" for point in state["points"])

    def test_fabricated_quote_is_dropped(self, monkeypatch):
        fake = FakeClient([
            '{"points": [{"slot_id": "features", "status": "Confirmed", '
            '"quote": "blockchain payments", "explanation": "invented"}]}',
        ])
        monkeypatch.setattr(agent_module, "get_client", lambda: fake)
        state = run_analysis(AnalyzeRequest(request_text=FIRST_REQUEST))
        assert not any(point.slot_id == "features" for point in state["points"])

    def test_failed_quote_is_retried_once_with_reason(self, monkeypatch):
        fake = FakeClient([
            '{"points": [{"slot_id": "features", "status": "Confirmed", '
            '"quote": "blockchain payments", "explanation": "invented"}]}',
            '{"points": [{"slot_id": "features", "status": "Confirmed", '
            '"quote": "blockchain", "explanation": "fixed"}]}',
        ])
        monkeypatch.setattr(agent_module, "get_client", lambda: fake)
        state = run_analysis(AnalyzeRequest(request_text="Build a blockchain website."))
        assert fake.calls == 2
        features = next(slot for slot in state["slot_results"] if slot.id == "features")
        assert features.status == PointStatus.CONFIRMED
        assert features.quote == "blockchain"

    def test_second_verification_failure_drops_the_point(self, monkeypatch):
        fake = FakeClient([
            '{"points": [{"slot_id": "features", "status": "Confirmed", '
            '"quote": "blockchain payments", "explanation": "invented"}]}',
            '{"points": [{"slot_id": "features", "status": "Confirmed", '
            '"quote": "crypto wallets", "explanation": "still invented"}]}',
        ])
        monkeypatch.setattr(agent_module, "get_client", lambda: fake)
        state = run_analysis(AnalyzeRequest(request_text="Build a blockchain website."))
        assert fake.calls == 2
        assert not any(point.slot_id == "features" for point in state["points"])

    def test_vague_only_confirmed_is_downgraded(self, monkeypatch):
        fake = FakeClient([
            '{"points": [{"slot_id": "deadline", "status": "Confirmed", '
            '"quote": "quickly", "explanation": "deadline"}]}',
        ])
        monkeypatch.setattr(agent_module, "get_client", lambda: fake)
        state = run_analysis(AnalyzeRequest(request_text=FIRST_REQUEST))
        deadline = next(slot for slot in state["slot_results"] if slot.id == "deadline")
        assert deadline.status == PointStatus.UNCLEAR
