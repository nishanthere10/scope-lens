"""LangGraph orchestration: Extract -> Verify -> Slot-check -> Rank (spec §6).

The model proposes; plain code decides. Verification, lexicon flags, slot
verdicts, scoring and brief assembly are deterministic. The graph never
raises: each stage falls back to its deterministic behaviour.
"""

import logging
from typing import Dict, List, Optional, TypedDict

from langgraph.graph import END, StateGraph

from api.brief import assemble_brief, assemble_checklist, assemble_questions
from api.extract import deterministic_extract, extract_with_retry, get_client, retry_failed_points
from api.lexicon import find_lexicon_flags, lexicon_points
from api.models import (
    AnalyzeRequest,
    BriefSection,
    ChecklistItem,
    CompletenessScore,
    ExtractedPoint,
    LexiconFlag,
    PointStatus,
    Question,
    SlotResult,
)
from api.score import calculate_completeness
from api.slots import LEXICON, SLOTS
from api.verify import filter_verified_points, get_dropped_points, verify_points

logger = logging.getLogger(__name__)

_VAGUE_TERMS = {term.term.lower() for term in LEXICON}
_STATUS_PRIORITY = {PointStatus.CONFIRMED: 3, PointStatus.UNCLEAR: 2, PointStatus.MISSING: 1}


class AgentState(TypedDict, total=False):
    request: AnalyzeRequest
    extracted_points: List[ExtractedPoint]
    verified_points: List[ExtractedPoint]
    lexicon_flags: List[LexiconFlag]
    points: List[ExtractedPoint]
    slot_results: List[SlotResult]
    completeness: Optional[CompletenessScore]
    brief: List[BriefSection]
    checklist: List[ChecklistItem]
    questions: List[Question]
    error: Optional[str]


def _merge_by_slot(groups: List[List[ExtractedPoint]]) -> List[ExtractedPoint]:
    """Keep the strongest point per slot; unslotted points are preserved."""
    best: Dict[str, ExtractedPoint] = {}
    extras: List[ExtractedPoint] = []
    for group in groups:
        for point in group:
            if point.slot_id is None:
                extras.append(point)
                continue
            current = best.get(point.slot_id)
            if current is None or _STATUS_PRIORITY[point.status] > _STATUS_PRIORITY[current.status]:
                best[point.slot_id] = point
    return list(best.values()) + extras


def _downgrade_vague_only(points: List[ExtractedPoint]) -> List[ExtractedPoint]:
    """A Confirmed claim whose whole quote is one vague term is really Unclear."""
    result: List[ExtractedPoint] = []
    for point in points:
        if point.status == PointStatus.CONFIRMED and point.quote.strip().lower() in _VAGUE_TERMS:
            point = point.model_copy(update={
                "status": PointStatus.UNCLEAR,
                "explanation": (point.explanation + " (downgraded: vague term)").strip(),
            })
        result.append(point)
    return result


def extract_node(state: AgentState) -> Dict:
    request = state["request"]
    client = get_client()
    model_points, error = extract_with_retry(
        client, request.request_text, request.request_type
    )
    rule_points = deterministic_extract(request.request_text)
    points = _merge_by_slot([model_points, rule_points])
    return {"extracted_points": points, "error": error}


def default_slot_results() -> List[SlotResult]:
    """All-Missing matrix from the slot registry (Rank/entry-point fallback)."""
    return [
        SlotResult(
            id=slot.id, name=slot.name, status=PointStatus.MISSING,
            explanation=None, question=slot.question, blocker=slot.blocker,
            rank=slot.rank, category=slot.category,
        )
        for slot in SLOTS
    ]


def verify_node(state: AgentState) -> Dict:
    request = state["request"]
    results = verify_points(request.request_text, state.get("extracted_points", []))
    # Spec §6: a failed point retries once with the reason; a second failure
    # drops it (verify_points already logs why). Retry never raises.
    failed = get_dropped_points(results)
    if failed:
        retry_points = retry_failed_points(
            get_client(),
            request.request_text,
            request.request_type,
            [
                (result.point.slot_id, result.point.quote, result.drop_reason or "quote not found")
                for result in failed
            ],
        )
        if retry_points:
            logger.info("Retrying %d failed point(s) after verification", len(retry_points))
            results = results + verify_points(request.request_text, retry_points)
    return {"verified_points": filter_verified_points(results)}


def slot_check_node(state: AgentState) -> Dict:
    request_text = state["request"].request_text
    flags = find_lexicon_flags(request_text)
    points = [
        point for point in _downgrade_vague_only(
            _merge_by_slot([state.get("verified_points", []), lexicon_points(flags)])
        )
        if point.status != PointStatus.MISSING
    ]
    by_slot = {point.slot_id: point for point in points if point.slot_id}

    slot_results: List[SlotResult] = []
    for slot in SLOTS:
        point = by_slot.get(slot.id)
        if point is None:
            slot_results.append(SlotResult(
                id=slot.id, name=slot.name, status=PointStatus.MISSING,
                explanation=None, question=slot.question, blocker=slot.blocker,
                rank=slot.rank, category=slot.category,
            ))
            continue
        slot_results.append(SlotResult(
            id=slot.id, name=slot.name, status=point.status,
            quote=point.quote or None, explanation=point.explanation or None,
            question=slot.question, blocker=slot.blocker, rank=slot.rank,
            category=slot.category, quote_start=point.quote_start, quote_end=point.quote_end,
            source=point.source,
        ))

    return {"lexicon_flags": flags, "points": points, "slot_results": slot_results}


def rank_node(state: AgentState) -> Dict:
    # Slot-check may have failed upstream; Rank must still emit a complete
    # response (spec §6 fallback: never a blank error). Slots default to the
    # registry matrix instead of propagating empty/missing state.
    slots = state.get("slot_results") or default_slot_results()
    return {
        "completeness": calculate_completeness(slots),
        "brief": assemble_brief(slots),
        "checklist": assemble_checklist(slots),
        "questions": assemble_questions(slots, state.get("lexicon_flags", [])),
    }


def _safe(node):
    """Wrap a node so an unexpected error degrades instead of crashing."""
    def wrapped(state: AgentState) -> Dict:
        try:
            return node(state)
        except Exception as exc:  # pragma: no cover - defensive
            logger.exception("Agent node failed")
            return {"error": str(exc)}
    return wrapped


def build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("extract", _safe(extract_node))
    graph.add_node("verify", _safe(verify_node))
    graph.add_node("slot_check", _safe(slot_check_node))
    graph.add_node("rank", _safe(rank_node))
    graph.set_entry_point("extract")
    graph.add_edge("extract", "verify")
    graph.add_edge("verify", "slot_check")
    graph.add_edge("slot_check", "rank")
    graph.add_edge("rank", END)
    return graph.compile()


AGENT_GRAPH = build_graph()


def run_analysis(request: AnalyzeRequest) -> AgentState:
    return AGENT_GRAPH.invoke({"request": request})
