"""Extraction: Groq proposes points, deterministic code always has a fallback.

The model is asked only to *propose* Confirmed/Unclear/Missing points with
verbatim quotes. It never writes the brief. Invalid JSON gets exactly one
retry with the reason; a second failure falls back to the deterministic
extractor and is logged.
"""

import json
import logging
import os
import re
from typing import List, Optional, Protocol, Tuple

from pydantic import ValidationError

from api import config  # noqa: F401  (loads .env before any os.getenv call)
from api.lexicon import word_pattern
from api.models import ExtractedPoint, PointSource, PointStatus, RequestType
from api.slots import LEXICON, SLOTS

logger = logging.getLogger(__name__)

# Groq decommissioned llama-3.3-70b-versatile (404 model_not_found, verified
# 2026-12-07); gpt-oss-120b is the served 120B-class replacement. Override
# with GROQ_MODEL without a code change.
MODEL_NAME = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

DELIVERABLE_NOUNS = (
    "landing page", "web site", "website", "web app", "application",
    "dashboard", "portal", "store", "shop", "site", "app",
)

PAGE_NAMES = (
    "home", "about", "services", "contact", "blog", "dashboard", "settings",
    "login", "sign up", "signup", "profile", "admin", "cart", "checkout",
    "pricing", "faq", "gallery", "portfolio",
)

DEADLINE_PATTERNS = (
    r"\b(?:by|before|until|till)\s+[A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?",
    r"\b(?:by|before|until|till)\s+[A-Z][a-z]+",
    r"\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)",
    r"\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b",
)

VAGUE_TIME = ("asap", "soon", "urgent", "urgently", "jaldi", "quickly", "jald")

# Relative deadlines are real constraints but not buildable dates. They must
# surface as Unclear (spec §8 case 5: "next month", "Diwali se pehle"), never
# disappear into Missing when the model is unavailable.
RELATIVE_DEADLINE_PATTERNS = (
    r"\bnext\s+(?:week|month|quarter|year)\b",
    r"\b(?:agle|agli|agla)\s+(?:mahine|hafte|saal)\b",
    r"\b(?:is|iss)\s+(?:mahine|hafte)\b",
    r"\b(?:end|start)\s+of\s+(?:the\s+)?(?:month|week|quarter|year)\b",
    r"\b(?:before|by|after)\s+(?:diwali|holi|eid|christmas|new\s+year)\b",
    r"\b(?:diwali|holi|eid|christmas)\s+se\s+pehle\b",
    r"\b(?:diwali|holi|eid|christmas)\s+ke\s+baad\b",
)

BUDGET_PATTERN = (
    r"[$₹€£]\s?\d[\d.,]*\s*(?:k|m|lakh|lac|crore|million)?"
    r"(?:\s*[-–]\s*[$₹€£]?\s?\d[\d.,]*\s*(?:k|m|lakh|lac|crore|million)?)?"
)


def _deadline_point(request_text: str) -> Optional[ExtractedPoint]:
    for pattern in DEADLINE_PATTERNS:
        match = re.search(pattern, request_text)
        if match:
            return ExtractedPoint(
                slot_id="deadline",
                status=PointStatus.CONFIRMED,
                quote=match.group(),
                explanation="Deadline stated in the request",
                source=PointSource.RULE,
            )
    for pattern in RELATIVE_DEADLINE_PATTERNS:
        match = re.search(pattern, request_text, re.IGNORECASE)
        if match:
            return ExtractedPoint(
                slot_id="deadline",
                status=PointStatus.UNCLEAR,
                quote=match.group(),
                explanation=f"\"{match.group()}\" is a relative deadline - confirm the exact date",
                source=PointSource.RULE,
            )
    for term in VAGUE_TIME:
        match = re.search(word_pattern(term), request_text, re.IGNORECASE)
        if match:
            return ExtractedPoint(
                slot_id="deadline",
                status=PointStatus.UNCLEAR,
                quote=match.group(),
                explanation=f"\"{match.group()}\" is a vague timeline - the exact date is open",
                source=PointSource.RULE,
            )
    return None


def _budget_point(request_text: str) -> Optional[ExtractedPoint]:
    match = re.search(BUDGET_PATTERN, request_text)
    if not match:
        return None
    return ExtractedPoint(
        slot_id="budget",
        status=PointStatus.CONFIRMED,
        quote=match.group(),
        explanation="Budget amount stated in the request",
        source=PointSource.RULE,
    )


def _pages_point(request_text: str) -> Optional[ExtractedPoint]:
    spans: list[tuple[int, int]] = []
    for name in PAGE_NAMES:
        spans.extend(match.span() for match in re.finditer(
            word_pattern(name), request_text, re.IGNORECASE))
    if not spans:
        return None
    start = min(span[0] for span in spans)
    end = max(span[1] for span in spans)
    if end - start > 120:
        start, end = next(iter(sorted(spans)))
    return ExtractedPoint(
        slot_id="pages",
        status=PointStatus.CONFIRMED,
        quote=request_text[start:end],
        explanation="Page or screen names listed in the request",
        source=PointSource.RULE,
    )


class CompletionClient(Protocol):
    def complete(self, prompt: str) -> str: ...


class GroqClient:
    def __init__(self, api_key: str) -> None:
        from groq import Groq
        # One 25s budget, no SDK-level retries: the API must answer fast enough
        # for a judge, and a slow/down model falls back to deterministic rules.
        self._client = Groq(api_key=api_key, timeout=25.0, max_retries=0)

    def complete(self, prompt: str) -> str:
        response = self._client.chat.completions.create(
            model=MODEL_NAME,
            messages=[
                {"role": "system", "content": "You extract requirements. Reply with JSON only."},
                {"role": "user", "content": prompt},
            ],
            temperature=0,
            response_format={"type": "json_object"},
            max_tokens=2000,
        )
        return response.choices[0].message.content or ""


def get_client() -> Optional[CompletionClient]:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return None
    try:
        return GroqClient(api_key)
    except ImportError:
        logger.warning("groq package not installed; using deterministic extraction")
        return None


def build_prompt(request_text: str, request_type: RequestType) -> str:
    slot_lines = "\n".join(
        f"- {slot.id} ({slot.category.value}, blocker={str(slot.blocker).lower()}): "
        f"{slot.definition} Confirmed when: {slot.confirmed_when}"
        for slot in SLOTS
    )
    lexicon_terms = ", ".join(term.term for term in LEXICON)
    return f"""Extract requirement points from this project request.

Request type: {request_type.value}
Request:
\"\"\"{request_text}\"\"\"

Slots:
{slot_lines}

Rules:
- Return JSON: {{"points": [{{"slot_id": "...", "status": "Confirmed|Unclear|Missing", "quote": "...", "explanation": "..."}}]}}
- Every Confirmed or Unclear point MUST quote a phrase copied verbatim from the request.
- Missing points must use an empty quote.
- A vague term alone is Unclear, never Confirmed. Vague terms include: {lexicon_terms}.
- If the request names a deliverable type (website, app, landing page, dashboard, portal, store...), deliverables is Confirmed and the quote is ONLY that noun (e.g. "website"), even when adjectives around it are vague. List the vague adjectives as their own Unclear points.
- If a slot is mentioned only through a vague lexicon term, return Unclear for that slot with the term as the quote — never Missing while the term appears in the request.
- Use only the slot ids listed above. Omit a slot rather than inventing one.
"""


def _strip_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def parse_points(raw: str) -> Tuple[List[ExtractedPoint], Optional[str]]:
    try:
        data = json.loads(_strip_fences(raw))
    except json.JSONDecodeError as exc:
        return [], f"invalid JSON: {exc}"

    items = data.get("points") if isinstance(data, dict) else None
    if not isinstance(items, list):
        return [], "JSON must contain a points array"

    valid_slot_ids = {slot.id for slot in SLOTS}
    points: List[ExtractedPoint] = []
    problems: List[str] = []
    for item in items:
        try:
            point = ExtractedPoint(**item)
        except (ValidationError, TypeError) as exc:
            problems.append(str(exc).splitlines()[0])
            continue
        if point.slot_id is not None and point.slot_id not in valid_slot_ids:
            problems.append(f"unknown slot id {point.slot_id!r}")
            continue
        points.append(point)

    error = "; ".join(problems) if problems and not points else None
    return points, error


def deterministic_extract(request_text: str) -> List[ExtractedPoint]:
    """No-model fallback: only what the text plainly states.

    Detects a deliverable noun for the deliverables slot. Vague terms are
    handled separately by the lexicon pass, so this never fabricates pages,
    features or deadlines.
    """
    points: List[ExtractedPoint] = []
    deliverable_matches = []
    for noun in DELIVERABLE_NOUNS:
        match = re.search(word_pattern(noun), request_text, re.IGNORECASE)
        if match:
            deliverable_matches.append(match)
    if deliverable_matches:
        first = min(deliverable_matches, key=lambda match: match.start())
        points.append(ExtractedPoint(
            slot_id="deliverables",
            status=PointStatus.CONFIRMED,
            quote=first.group(),
            explanation="Deliverable type stated in the request",
            source=PointSource.RULE,
        ))
    for rule in (_pages_point, _deadline_point, _budget_point):
        point = rule(request_text)
        if point is not None:
            points.append(point)
    return points


def extract_with_retry(
    client: Optional[CompletionClient],
    request_text: str,
    request_type: RequestType,
) -> Tuple[List[ExtractedPoint], Optional[str]]:
    """Return (model points, error). Retries invalid output exactly once."""
    if client is None:
        return [], None

    prompt = build_prompt(request_text, request_type)
    try:
        raw = client.complete(prompt)
    except Exception as exc:  # model down/renamed/quota: deterministic fallback takes over
        logger.warning("Model call failed, using deterministic extraction: %s", exc)
        return [], f"model unavailable: {exc}"
    points, error = parse_points(raw)
    if error is None:
        return points, None

    logger.warning("Extraction retry: %s", error)
    retry_prompt = (
        f"{prompt}\n\nYour previous reply was invalid: {error}\n"
        "Return corrected JSON only."
    )
    try:
        retry_raw = client.complete(retry_prompt)
    except Exception as exc:
        logger.warning("Model retry call failed, using deterministic extraction: %s", exc)
        return [], f"model unavailable: {exc}"
    points, second_error = parse_points(retry_raw)
    if second_error is not None:
        logger.error("Extraction dropped after retry: %s", second_error)
    return points, second_error


def retry_failed_points(
    client: Optional[CompletionClient],
    request_text: str,
    request_type: RequestType,
    failures: List[Tuple[Optional[str], str, str]],
) -> List[ExtractedPoint]:
    """One retry for points whose quotes failed verification (spec §6).

    ``failures`` is a list of (slot_id, quote, reason). Returns freshly
    parsed points (not yet verified); the caller re-verifies them and drops
    second failures. Any failure here degrades to dropping the points -
    this helper never raises.
    """
    if client is None or not failures:
        return []
    lines = "\n".join(
        f"- slot={slot_id!r} quote={quote!r} reason: {reason}"
        for slot_id, quote, reason in failures
    )
    prompt = (
        build_prompt(request_text, request_type)
        + "\n\nThese points were rejected because their quotes are not verbatim substrings of the request:\n"
        + lines
        + "\nReturn corrected JSON only. Quote phrases copied exactly from the request, "
        "or omit the point entirely."
    )
    try:
        raw = client.complete(prompt)
    except Exception as exc:
        logger.warning("Verification-retry call failed; dropping failed points: %s", exc)
        return []
    points, error = parse_points(raw)
    if error is not None:
        logger.warning("Verification-retry reply invalid; dropping failed points: %s", error)
        return []
    return points
