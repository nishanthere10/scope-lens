import os
import json
import logging
import re
from typing import Dict, Any, List, Optional

from pydantic import BaseModel

from api.models import (
    AnalyzeRequest, ExtractedPoint, PointStatus, SlotResult,
    SlotCategory, LexiconFlag
)
from api.verify import verify_points, filter_verified_points
from api.slots import SLOTS, SLOT_BY_ID, LEXICON
from api.score import calculate_completeness
from api.brief import assemble_brief, assemble_checklist, assemble_questions

logger = logging.getLogger(__name__)


class AgentState(BaseModel):
    request: AnalyzeRequest
    extracted_points: List[ExtractedPoint] = []
    verified_points: List[ExtractedPoint] = []
    slot_results: List[SlotResult] = []
    completeness: Any = None
    brief: List[Any] = []
    checklist: List[Any] = []
    questions: List[Any] = []
    lexicon_flags: List[LexiconFlag] = []
    error: Optional[str] = None


def load_groq_client():
    """Load Groq client if API key available."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return None
    try:
        from groq import Groq
        return Groq(api_key=api_key)
    except ImportError:
        logger.warning("Groq package not installed")
        return None


GROQ_CLIENT = load_groq_client()


EXTRACTION_PROMPT = """You are a precise requirements extractor. Given a vague project request, extract structured points for each slot.

Return ONLY valid JSON matching this schema:
{
  "points": [
    {"slot_id": "string", "status": "Confirmed|Unclear|Missing", "quote": "verbatim phrase from request", "explanation": "string"}
  ]
}

Rules:
- EVERY point MUST have a verbatim quote from the original request text
- Confirmed: clear requirement stated explicitly
- Unclear: vague term used (from lexicon) - quote the vague term
- Missing: no mention at all - quote will be empty string
- Slot IDs: deliverables, pages, features, content_owner, assets, deadline, budget, acceptance, approver, revisions, hosting, maintenance
- If request_type is not "website", still extract for website slots but note limitation

Request: {request_text}
Request type: {request_type}

Lexicon of vague terms to flag as Unclear:
{lexicon_terms}
"""


def find_verbatim_in_request(request_text: str, keywords: List[str]) -> Optional[str]:
    """Find the first verbatim occurrence of any keyword in request_text (case-insensitive)."""
    import re
    for kw in keywords:
        pattern = re.compile(re.escape(kw), re.IGNORECASE)
        match = pattern.search(request_text)
        if match:
            return match.group()
    return None


def fallback_extract(request_text: str) -> List[ExtractedPoint]:
    """Keyword-based fallback extraction when Groq is not available."""
    points = []
    text_lower = request_text.lower()
    
    # Deliverables
    deliverables_keywords = ["website", "site", "page", "app", "application", "dashboard", "portal"]
    found = find_verbatim_in_request(request_text, deliverables_keywords)
    if found:
        points.append(ExtractedPoint(
            slot_id="deliverables",
            status=PointStatus.CONFIRMED,
            quote=found,
            explanation="Deliverable type mentioned"
        ))
    
    # Pages - detect page names
    page_keywords = ["home", "about", "contact", "services", "blog", "dashboard", "settings", "login", "signup", "profile", "admin", "shop", "cart", "checkout"]
    found_pages = []
    for kw in page_keywords:
        match = find_verbatim_in_request(request_text, [kw])
        if match:
            found_pages.append(match)
    if found_pages:
        points.append(ExtractedPoint(
            slot_id="pages",
            status=PointStatus.CONFIRMED,
            quote=", ".join(found_pages),
            explanation=f"Pages mentioned: {', '.join(found_pages)}"
        ))
    
    # Deadline - detect date/time patterns
    deadline_patterns = [
        r"by\s+\w+\s+\d{1,2}",  # "by March 15"
        r"by\s+\w+",            # "by Diwali"
        r"before\s+\w+",        # "before Diwali"
        r"launch\s+\w+",        # "launch soon"
        r"in\s+\d+\s+weeks?",   # "in 6 weeks"
        r"\d+\s+weeks?\s+from", # "6 weeks from"
    ]
    for pattern in deadline_patterns:
        match = re.search(pattern, text_lower)
        if match:
            # Get verbatim from original text
            start, end = match.span()
            verbatim = request_text[start:end]
            points.append(ExtractedPoint(
                slot_id="deadline",
                status=PointStatus.CONFIRMED if "by" in match.group() or "before" in match.group() else PointStatus.UNCLEAR,
                quote=verbatim,
                explanation="Deadline or timeline mentioned"
            ))
            break
    
    # Budget - detect currency amounts
    budget_patterns = [
        r"\$\d+k?-?\d*k?",      # $10k-15k
        r"\$\d+,?\d*",          # $10,000
        r"₹\d+,?\d*",           # ₹5 lakh
        r"budget\s+\$\d+",      # budget $10k
        r"under\s+\$\d+",       # under $5000
    ]
    for pattern in budget_patterns:
        match = re.search(pattern, text_lower)
        if match:
            start, end = match.span()
            verbatim = request_text[start:end]
            points.append(ExtractedPoint(
                slot_id="budget",
                status=PointStatus.CONFIRMED,
                quote=verbatim,
                explanation="Budget mentioned"
            ))
            break
    
    # Features - detect action words
    feature_keywords = ["sign up", "signup", "register", "login", "auth", "payment", "cart", "checkout", "search", "filter", "dashboard", "admin", "cms", "blog", "newsletter", "contact form", "booking", "appointment"]
    found_features = []
    for kw in feature_keywords:
        match = find_verbatim_in_request(request_text, [kw])
        if match:
            found_features.append(match)
    if found_features:
        points.append(ExtractedPoint(
            slot_id="features",
            status=PointStatus.CONFIRMED,
            quote=", ".join(found_features[:3]),
            explanation=f"Features mentioned: {', '.join(found_features[:3])}"
        ))
    
    return points


def extract_node(state: AgentState) -> Dict[str, Any]:
    """Node 1: Extract points using Groq LLM (JSON mode)."""
    if not GROQ_CLIENT:
        logger.info("No Groq client - using fallback extraction")
        return {"extracted_points": fallback_extract(state.request.request_text)}
    
    lexicon_terms = "\n".join([f"- {t.term}: {t.decision}" for t in LEXICON])
    
    prompt = EXTRACTION_PROMPT.format(
        request_text=state.request.request_text,
        request_type=state.request.request_type.value,
        lexicon_terms=lexicon_terms
    )
    
    try:
        response = GROQ_CLIENT.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": "You are a precise requirements extractor. Output only valid JSON."},
                {"role": "user", "content": prompt}
            ],
            temperature=0,
            response_format={"type": "json_object"},
            max_tokens=2000
        )
        
        content = response.choices[0].message.content
        data = json.loads(content)
        points = [ExtractedPoint(**p) for p in data.get("points", [])]
        logger.info(f"Extracted {len(points)} points from LLM")
        return {"extracted_points": points}
        
    except Exception as e:
        logger.error(f"Extraction failed: {e}")
        return {"extracted_points": [], "error": f"Extraction failed: {e}"}


def verify_node(state: AgentState) -> Dict[str, Any]:
    """Node 2: Verify points have verbatim quotes (deterministic)."""
    verified = verify_points(state.request.request_text, state.extracted_points)
    verified_points = filter_verified_points(verified)
    
    dropped = len(state.extracted_points) - len(verified_points)
    if dropped:
        logger.warning(f"Dropped {dropped} points without matching quotes")
    
    return {"verified_points": verified_points}


def slot_check_node(state: AgentState) -> Dict[str, Any]:
    """Node 3: Map verified points to slots, apply lexicon flags."""
    request_text = state.request.request_text.lower()
    slot_results = []
    lexicon_flags = []
    
    # Check lexicon flags
    for term in LEXICON:
        if term.term.lower() in request_text:
            pattern = re.compile(re.escape(term.term), re.IGNORECASE)
            match = pattern.search(state.request.request_text)
            if match:
                lexicon_flags.append(LexiconFlag(
                    term=term.term,
                    decision=term.decision,
                    category=term.category,
                    matched_text=match.group()
                ))
    
    # Build slot results - use fallback detection if no extracted points
    has_extracted = len(state.verified_points) > 0
    
    for slot in SLOTS:
        point = next((p for p in state.verified_points if p.slot_id == slot.id), None)
        
        if point:
            status = point.status
            quote = point.quote
            explanation = point.explanation
        elif not has_extracted and slot.id == "deliverables":
            # Fallback: detect deliverables from keywords
            deliverables_keywords = ["website", "site", "page", "app", "application", "dashboard", "portal"]
            found_kw = next((kw for kw in deliverables_keywords if kw in request_text), None)
            if found_kw:
                status = PointStatus.CONFIRMED
                quote = found_kw
                explanation = "Deliverable type mentioned in request"
            else:
                status = PointStatus.MISSING
                quote = None
                explanation = None
        else:
            status = PointStatus.MISSING
            quote = None
            explanation = None
        
        slot_results.append(SlotResult(
            id=slot.id,
            name=slot.name,
            status=status,
            quote=quote,
            explanation=explanation,
            question=slot.question,
            blocker=slot.blocker,
            rank=slot.rank,
            category=slot.category
        ))
    
    return {"slot_results": slot_results, "lexicon_flags": lexicon_flags}


def rank_node(state: AgentState) -> Dict[str, Any]:
    """Node 4: Calculate completeness, assemble brief, checklist, questions."""
    completeness = calculate_completeness(state.slot_results)
    brief = assemble_brief(state.slot_results, state.verified_points)
    checklist = assemble_checklist(state.slot_results)
    questions = assemble_questions(state.slot_results)
    
    return {
        "completeness": completeness,
        "brief": brief,
        "checklist": checklist,
        "questions": questions
    }


def run_analysis_sync(request: AnalyzeRequest) -> AgentState:
    """Run the full analysis pipeline synchronously."""
    state = AgentState(request=request)
    
    # Node 1: Extract
    updates = extract_node(state)
    for k, v in updates.items():
        setattr(state, k, v)
    
    # Node 2: Verify
    updates = verify_node(state)
    for k, v in updates.items():
        setattr(state, k, v)
    
    # Node 3: Slot check
    updates = slot_check_node(state)
    for k, v in updates.items():
        setattr(state, k, v)
    
    # Node 4: Rank
    updates = rank_node(state)
    for k, v in updates.items():
        setattr(state, k, v)
    
    return state


async def run_analysis(request: AnalyzeRequest) -> AgentState:
    """Run the full analysis pipeline (async wrapper for FastAPI)."""
    return run_analysis_sync(request)