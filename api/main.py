import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from api.models import AnalyzeRequest, AnalyzeResponse
from api.agent import run_analysis
from api.audit import init_db, create_audit_entry
from api.slots import SLOTS, LEXICON
from api.score import calculate_completeness
from api.brief import assemble_brief, assemble_checklist, assemble_questions
from api.verify import verify_points, filter_verified_points

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("Database initialized")
    yield
    logger.info("Shutting down")


app = FastAPI(
    title="ScopeLens API",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def build_fallback_response(request: AnalyzeRequest) -> AnalyzeResponse:
    """Fallback response when LLM extraction fails - uses deterministic layer only."""
    from api.models import PointStatus, SlotResult, SlotCategory, ExtractedPoint, CompletenessScore
    
    # Lexicon flags
    lexicon_flags = []
    request_lower = request.request_text.lower()
    for term in LEXICON:
        if term.term.lower() in request_lower:
            import re
            pattern = re.compile(re.escape(term.term), re.IGNORECASE)
            match = pattern.search(request.request_text)
            if match:
                from api.models import LexiconFlag
                lexicon_flags.append(LexiconFlag(
                    term=term.term,
                    decision=term.decision,
                    category=term.category,
                    matched_text=match.group()
                ))
    
    # Slot results - all Missing initially
    slot_results = []
    for slot in SLOTS:
        slot_results.append(SlotResult(
            id=slot.id,
            name=slot.name,
            status=PointStatus.MISSING,
            quote=None,
            explanation=None,
            question=slot.question,
            blocker=slot.blocker,
            rank=slot.rank,
            category=slot.category
        ))
    
    # Check for explicit deliverables mention
    deliverables_keywords = ["website", "site", "page", "app", "application", "dashboard", "portal"]
    if any(kw in request_lower for kw in deliverables_keywords):
        for sr in slot_results:
            if sr.id == "deliverables":
                sr.status = PointStatus.CONFIRMED
                sr.quote = next(kw for kw in deliverables_keywords if kw in request_lower)
                sr.explanation = "Deliverable type mentioned in request"
                break
    
    # Completeness
    completeness = calculate_completeness(slot_results)
    
    # Brief, checklist, questions
    brief = assemble_brief(slot_results, [])
    checklist = assemble_checklist(slot_results)
    questions = assemble_questions(slot_results)
    
    return AnalyzeResponse(
        points=[],
        slots=slot_results,
        completeness=completeness,
        brief=brief,
        checklist=checklist,
        questions=questions,
        lexicon_flags=lexicon_flags,
        audit_id="fallback"
    )


@app.post("/analyse", response_model=AnalyzeResponse)
async def analyse(request: AnalyzeRequest):
    """
    Analyze a vague project request and return structured brief.
    """
    logger.info(f"Analyzing request: {request.request_text[:100]}...")
    
    # Only website is live in Round 2
    if request.request_type != "website":
        logger.warning(f"Request type {request.request_type} not live - using website behavior")
    
    try:
        # Run full pipeline
        result = await run_analysis(request)
        
        # Build response
        response = AnalyzeResponse(
            points=result.verified_points,
            slots=result.slot_results,
            completeness=result.completeness,
            brief=result.brief,
            checklist=result.checklist,
            questions=result.questions,
            lexicon_flags=result.lexicon_flags,
            audit_id="pending"
        )
        
        # Audit log
        try:
            audit_entry = create_audit_entry(request, response)
            response.audit_id = audit_entry.id
        except Exception as e:
            logger.error(f"Audit logging failed: {e}")
        
        return response
        
    except Exception as e:
        logger.error(f"Analysis failed: {e}, using fallback")
        # Fallback: deterministic layer only
        return build_fallback_response(request)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ScopeLens API"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", 8000)))