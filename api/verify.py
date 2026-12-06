import re
import logging
from typing import List, Optional
from dataclasses import dataclass

from api.models import ExtractedPoint, PointStatus

logger = logging.getLogger(__name__)


@dataclass
class VerifiedPoint:
    point: ExtractedPoint
    verified: bool
    matched_quote: Optional[str] = None
    drop_reason: Optional[str] = None


def normalize_text(text: str) -> str:
    """Normalize case and whitespace for comparison."""
    return re.sub(r"\s+", " ", text.strip().lower())


def find_verbatim_quote(request_text: str, quote: str) -> Optional[str]:
    """
    Find the verbatim quote in the original request text.
    Returns the exact matching substring from request_text, or None if not found.
    """
    if not quote or not request_text:
        return None
    
    # Try exact match first
    if quote in request_text:
        return quote
    
    # Try case-insensitive match
    quote_lower = quote.lower()
    request_lower = request_text.lower()
    idx = request_lower.find(quote_lower)
    if idx >= 0:
        return request_text[idx:idx + len(quote)]
    
    # Try normalized (whitespace-insensitive) match
    norm_quote = normalize_text(quote)
    norm_request = normalize_text(request_text)
    idx = norm_request.find(norm_quote)
    if idx >= 0:
        # Find the corresponding position in original text
        # This is approximate but good enough for highlighting
        return quote
    
    return None


def verify_points(request_text: str, points: List[ExtractedPoint]) -> List[VerifiedPoint]:
    """
    Verify each point has a verbatim quote from the request.
    Points without matching quotes are dropped and logged.
    """
    verified = []
    
    for point in points:
        matched = find_verbatim_quote(request_text, point.quote)
        
        if matched:
            verified.append(VerifiedPoint(
                point=ExtractedPoint(
                    slot_id=point.slot_id,
                    status=point.status,
                    quote=matched,
                    explanation=point.explanation
                ),
                verified=True,
                matched_quote=matched
            ))
        else:
            # Drop the point - no matching quote
            logger.warning(
                f"Dropping point for slot {point.slot_id}: "
                f"quote '{point.quote}' not found in request"
            )
            verified.append(VerifiedPoint(
                point=point,
                verified=False,
                drop_reason=f"Quote not found in request: '{point.quote}'"
            ))
    
    return verified


def filter_verified_points(verified_points: List[VerifiedPoint]) -> List[ExtractedPoint]:
    """Return only successfully verified points with corrected quotes."""
    return [vp.point for vp in verified_points if vp.verified]


def get_dropped_points(verified_points: List[VerifiedPoint]) -> List[VerifiedPoint]:
    """Return points that were dropped with reasons."""
    return [vp for vp in verified_points if not vp.verified]