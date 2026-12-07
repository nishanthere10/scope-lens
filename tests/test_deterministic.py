"""Deterministic-layer tests: quote verification, lexicon, score, brief."""

from api.brief import assemble_brief, assemble_checklist, assemble_questions
from api.lexicon import find_lexicon_flags, lexicon_points
from api.models import PointStatus, SlotCategory, SlotResult
from api.score import calculate_completeness
from api.slots import LEXICON, SLOTS
from api.verify import find_quote, verify_points


class TestQuoteVerification:
    def test_exact_match(self):
        match = find_quote("Build a modern website quickly.", "modern website")
        assert match is not None
        assert match.quote == "modern website"

    def test_case_and_whitespace_normalised_returns_original_substring(self):
        request = "Build a modern website quickly."
        match = find_quote(request, "MODERN   website")
        assert match is not None
        assert match.quote == "modern website"
        assert request[match.start:match.end] == match.quote

    def test_no_match_returns_none(self):
        assert find_quote("Build a website.", "mobile app") is None

    def test_missing_points_pass_without_evidence(self):
        from api.models import ExtractedPoint

        results = verify_points("Build a website.", [
            ExtractedPoint(slot_id="budget", status=PointStatus.MISSING),
        ])
        assert results[0].verified is True

    def test_fabricated_quote_is_dropped(self):
        from api.models import ExtractedPoint

        results = verify_points("Build a website.", [
            ExtractedPoint(slot_id="features", status=PointStatus.CONFIRMED,
                           quote="blockchain payments"),
        ])
        assert results[0].verified is False
        assert "not found" in results[0].drop_reason


class TestLexicon:
    def test_word_boundaries(self):
        flags = find_lexicon_flags("A delivery dashboard with modernize tools")
        terms = {flag.term for flag in flags}
        assert "live" not in terms
        assert "modern" not in terms

    def test_first_case_flags_modern_and_quickly(self):
        flags = find_lexicon_flags("Build a modern website quickly.")
        assert {flag.term for flag in flags} == {"modern", "quickly"}

    def test_lexicon_points_map_categories_to_slots(self):
        points = lexicon_points(find_lexicon_flags("Build a modern website quickly."))
        by_slot = {point.slot_id: point for point in points if point.slot_id}
        assert "deadline" in by_slot
        assert by_slot["deadline"].status == PointStatus.UNCLEAR

    def test_lexicon_is_loaded(self):
        assert len(LEXICON) >= 40


class TestSlots:
    def test_twelve_slots_with_expected_blockers(self):
        assert len(SLOTS) == 12
        assert {slot.id for slot in SLOTS if slot.blocker} == {
            "deliverables", "pages", "features", "deadline",
        }

    def test_ranks_are_unique_and_put_deadline_before_content(self):
        ranks = [slot.rank for slot in SLOTS]
        assert sorted(ranks) == list(range(1, 13))
        by_id = {slot.id: slot for slot in SLOTS}
        assert by_id["deadline"].rank == 4
        assert by_id["deadline"].rank < by_id["content_owner"].rank
        assert by_id["deadline"].rank < by_id["assets"].rank


class TestCompletenessScore:
    def test_first_case_is_thirteen_percent(self):
        slots = [
            SlotResult(id="deliverables", name="Deliverables", status=PointStatus.CONFIRMED,
                       quote="website", blocker=True, rank=1, category=SlotCategory.SCOPE),
            SlotResult(id="pages", name="Pages", status=PointStatus.MISSING,
                       blocker=True, rank=2, category=SlotCategory.SCOPE),
            SlotResult(id="features", name="Features", status=PointStatus.MISSING,
                       blocker=True, rank=3, category=SlotCategory.SCOPE),
            SlotResult(id="deadline", name="Deadline", status=PointStatus.UNCLEAR,
                       quote="quickly", blocker=True, rank=6, category=SlotCategory.DEADLINE),
        ]
        score = calculate_completeness(slots)
        assert score.confirmed_blockers == 1
        assert score.total_blockers == 4
        assert score.score == 25.0  # 3 / (4 blockers * 3) * 100

    def test_all_confirmed_is_hundred(self):
        slots = [
            SlotResult(id=slot.id, name=slot.name, status=PointStatus.CONFIRMED,
                       quote="x", blocker=slot.blocker, rank=slot.rank, category=slot.category)
            for slot in SLOTS
        ]
        assert calculate_completeness(slots).score == 100.0


class TestBriefAssembly:
    def test_confirmed_only_shows_quote(self):
        slots = [
            SlotResult(id="deliverables", name="Deliverables", status=PointStatus.CONFIRMED,
                       quote="website", blocker=True, rank=1, category=SlotCategory.SCOPE),
            SlotResult(id="pages", name="Pages", status=PointStatus.MISSING,
                       blocker=True, rank=2, category=SlotCategory.SCOPE),
        ]
        brief = assemble_brief(slots)
        scope = next(section for section in brief if section.title == "Scope")
        assert "website" in scope.content
        assert "To be confirmed" in scope.content

    def test_checklist_tracks_blockers(self):
        slots = [
            SlotResult(id="deliverables", name="Deliverables", status=PointStatus.CONFIRMED,
                       quote="website", blocker=True, rank=1, category=SlotCategory.SCOPE),
            SlotResult(id="pages", name="Pages", status=PointStatus.MISSING,
                       question="Which pages?", blocker=True, rank=2,
                       category=SlotCategory.SCOPE),
        ]
        checklist = assemble_checklist(slots)
        assert checklist[0].done is True
        assert checklist[1].done is False
        assert "To be confirmed" in checklist[1].text

    def test_unclear_renders_to_be_confirmed_without_quote(self):
        slots = [
            SlotResult(id="features", name="Features", status=PointStatus.UNCLEAR,
                       quote="modern", blocker=True, rank=3, category=SlotCategory.SCOPE),
        ]
        content = assemble_brief(slots)[0].content
        assert "To be confirmed" in content
        assert "modern" not in content

    def test_padding_questions_confirm_settled_slots(self):
        slots = [
            SlotResult(id=slot.id, name=slot.name,
                       status=PointStatus.MISSING if slot.id == "budget" else PointStatus.CONFIRMED,
                       quote=None if slot.id == "budget" else "stated",
                       question=slot.question, blocker=slot.blocker, rank=slot.rank,
                       category=slot.category)
            for slot in SLOTS
        ]
        questions = assemble_questions(slots)
        assert 5 <= len(questions) <= 8
        assert len({q.slot_id for q in questions}) == len(questions)
        padded = [q for q in questions if q.slot_id != "budget"]
        assert padded and all(q.text.startswith("Anything to add") for q in padded)

    def test_rank_node_falls_back_without_upstream_state(self):
        from api.agent import rank_node

        out = rank_node({})
        assert out["completeness"].score == 0.0
        assert out["brief"] and out["checklist"] and out["questions"]

    def test_questions_are_ranked_and_bounded(self):
        slots = [
            SlotResult(id=slot.id, name=slot.name,
                       status=PointStatus.CONFIRMED if slot.id == "deliverables" else PointStatus.MISSING,
                       question=slot.question, blocker=slot.blocker, rank=slot.rank,
                       category=slot.category)
            for slot in SLOTS
        ]
        questions = assemble_questions(slots)
        assert 5 <= len(questions) <= 8
        assert [q.rank for q in questions] == list(range(1, len(questions) + 1))
        # Spec §5.5: scope blockers, then deadline, then content.
        assert questions[0].slot_id == "pages"
        by_id = {q.slot_id: q for q in questions}
        assert by_id["deadline"].rank < by_id["content_owner"].rank
        assert by_id["deadline"].rank < by_id["assets"].rank

    def test_style_question_is_added_after_content_before_budget(self):
        slots = [
            SlotResult(id=slot.id, name=slot.name,
                       status=PointStatus.CONFIRMED if slot.id == "deliverables" else PointStatus.MISSING,
                       question=slot.question, blocker=slot.blocker, rank=slot.rank,
                       category=slot.category)
            for slot in SLOTS
        ]
        flags = find_lexicon_flags("Build a modern website quickly.")
        questions = assemble_questions(slots, flags)
        assert 5 <= len(questions) <= 8
        by_id = {q.slot_id: q for q in questions}
        assert "style" in by_id
        assert "modern" in by_id["style"].text
        assert by_id["content_owner"].rank < by_id["style"].rank
        assert by_id["style"].rank < by_id["budget"].rank
        assert [q.rank for q in questions] == list(range(1, len(questions) + 1))
        assert len(by_id) == len(questions)


class TestFollowUpMerge:
    def test_followup_answers_are_extractable_verbatim(self):
        from api.extract import deterministic_extract

        combined = (
            "Build a website quickly.\n\nClient follow-up:\n"
            "Pages: Home, Menu and Contact. Launch by March 15. Budget $10k."
        )
        points = deterministic_extract(combined)
        confirmed = {p.slot_id: p.quote for p in points if p.status == PointStatus.CONFIRMED}
        assert confirmed["pages"] == "Home, Menu and Contact"
        assert confirmed["deadline"] == "by March 15"
        assert confirmed["budget"] == "$10k"

    def test_relative_deadline_is_unclear_not_missing(self):
        from api.extract import deterministic_extract

        points = deterministic_extract(
            "Mere startup ke liye website banani hai, next month tak ready chahiye"
        )
        deadline = next(point for point in points if point.slot_id == "deadline")
        assert deadline.status == PointStatus.UNCLEAR
        assert deadline.quote.lower() == "next month"
