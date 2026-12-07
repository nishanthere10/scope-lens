"""Vague-language detection and the Unclear points it produces (spec §5.4).

Matching is word-boundary based and longest-term-first, so "modernize" does not
flag "modern" and "delivery" does not flag "live". Each flag names the open
decision it leaves. A flag whose category maps to a real slot becomes an
Unclear point on that slot; the rest stay visible as unslotted points.
"""

import re
from typing import Dict, List, Optional

from api.models import ExtractedPoint, LexiconFlag, PointSource, PointStatus
from api.slots import LEXICON, SLOT_BY_ID

# Which slot can close a vague term of each lexicon category.
CATEGORY_TO_SLOT: Dict[str, Optional[str]] = {
    "deadline": "deadline",
    "budget": "budget",
    "content": "content_owner",
    "style": None,
    "scope": None,
}


def word_pattern(term: str) -> str:
    """Word-boundary regex source for a term (shared with the extractor)."""
    return r"(?<![A-Za-z0-9])" + re.escape(term) + r"(?![A-Za-z0-9])"


def _pattern(term: str) -> re.Pattern:
    return re.compile(word_pattern(term), re.IGNORECASE)


def _terms_longest_first() -> List:
    return sorted(LEXICON, key=lambda item: len(item.term), reverse=True)


def find_lexicon_flags(request_text: str) -> List[LexiconFlag]:
    flags: List[LexiconFlag] = []
    consumed: List[tuple] = []

    for term in _terms_longest_first():
        for match in _pattern(term.term).finditer(request_text):
            start, end = match.span()
            if any(start < other_end and end > other_start for other_start, other_end in consumed):
                continue
            consumed.append((start, end))
            flags.append(LexiconFlag(
                term=term.term,
                decision=term.decision,
                category=term.category,
                matched_text=match.group(),
                start=start,
                end=end,
            ))

    flags.sort(key=lambda flag: flag.start)
    return flags


def lexicon_points(flags: List[LexiconFlag]) -> List[ExtractedPoint]:
    """Turn flags into Unclear points, one per (slot, term)."""
    points: List[ExtractedPoint] = []
    seen = set()
    for flag in flags:
        slot_id = CATEGORY_TO_SLOT.get(flag.category)
        if slot_id and slot_id not in SLOT_BY_ID:
            slot_id = None
        key = (slot_id, flag.term.lower())
        if key in seen:
            continue
        seen.add(key)
        points.append(ExtractedPoint(
            slot_id=slot_id,
            status=PointStatus.UNCLEAR,
            quote=flag.matched_text,
            explanation=f"\"{flag.term}\" is vague - {flag.decision}",
            quote_start=flag.start,
            quote_end=flag.end,
            source=PointSource.LEXICON,
        ))
    return points
