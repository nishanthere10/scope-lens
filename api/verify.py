"""Quote-or-reject: the deterministic evidence gate (spec §6).

Every Confirmed/Unclear point must carry a phrase that really occurs in the
pasted request. Matching is case- and whitespace-insensitive, but the quote we
return is always the exact substring of the original text, together with its
character span, so highlighting is precise. No model call happens here.
"""

import logging
from dataclasses import dataclass
from typing import List, Optional, Tuple

from api.models import ExtractedPoint, PointStatus

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class QuoteMatch:
    quote: str
    start: int
    end: int


@dataclass
class VerifiedPoint:
    point: ExtractedPoint
    verified: bool
    drop_reason: Optional[str] = None


def normalize_with_index(text: str) -> Tuple[str, List[int]]:
    """Lowercase and collapse whitespace, mapping each normalised char back
    to its index in the original string."""
    chars: List[str] = []
    index: List[int] = []
    previous_was_space = False
    for i, ch in enumerate(text):
        if ch.isspace():
            if not chars or previous_was_space:
                continue
            chars.append(" ")
            index.append(i)
            previous_was_space = True
        else:
            chars.append(ch.lower())
            index.append(i)
            previous_was_space = False
    while chars and chars[-1] == " ":
        chars.pop()
        index.pop()
    return "".join(chars), index


def find_quote(request_text: str, quote: str) -> Optional[QuoteMatch]:
    """Return the exact substring of request_text matching quote, or None."""
    if not quote or not quote.strip() or not request_text:
        return None

    exact = request_text.find(quote)
    if exact >= 0:
        return QuoteMatch(request_text[exact:exact + len(quote)], exact, exact + len(quote))

    normalized_request, index_map = normalize_with_index(request_text)
    normalized_quote, _ = normalize_with_index(quote)
    if not normalized_quote:
        return None

    position = normalized_request.find(normalized_quote)
    if position < 0:
        return None

    start = index_map[position]
    end = index_map[position + len(normalized_quote) - 1] + 1
    return QuoteMatch(request_text[start:end], start, end)


def verify_point(request_text: str, point: ExtractedPoint) -> VerifiedPoint:
    """Verify one point. Missing points carry no evidence and always pass."""
    if point.status == PointStatus.MISSING:
        return VerifiedPoint(point=point, verified=True)

    match = find_quote(request_text, point.quote)
    if match is None:
        reason = f"quote not found in request: {point.quote!r}"
        return VerifiedPoint(point=point, verified=False, drop_reason=reason)

    verified = point.model_copy(update={
        "quote": match.quote,
        "quote_start": match.start,
        "quote_end": match.end,
    })
    return VerifiedPoint(point=verified, verified=True)


def verify_points(request_text: str, points: List[ExtractedPoint]) -> List[VerifiedPoint]:
    results: List[VerifiedPoint] = []
    for point in points:
        result = verify_point(request_text, point)
        if not result.verified:
            logger.warning(
                "Dropping %s point for slot %s: %s",
                point.status.value, point.slot_id, result.drop_reason,
            )
        results.append(result)
    return results


def filter_verified_points(results: List[VerifiedPoint]) -> List[ExtractedPoint]:
    return [result.point for result in results if result.verified]


def get_dropped_points(results: List[VerifiedPoint]) -> List[VerifiedPoint]:
    return [result for result in results if not result.verified]
