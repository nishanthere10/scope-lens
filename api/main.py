"""FastAPI entry point - one endpoint: POST /analyse (spec §7)."""

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from api.agent import default_slot_results, run_analysis
from api.audit import create_audit_entry, init_db
from api.auth import router as auth_router
from api.models import AnalyzeRequest, AnalyzeResponse, RequestType
from api.projects import router as projects_router
from api.score import calculate_completeness
from api.versions import router as versions_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("ScopeLens API ready")
    yield


app = FastAPI(title="ScopeLens API", version="1.0.0", lifespan=lifespan)

_origins = [
    origin.strip()
    for origin in os.getenv(
        "SCOPELENS_CORS_ORIGINS",
        "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001,http://localhost:3010,http://127.0.0.1:3010",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    # Authorization carries the access token; the frontend origin is not
    # the API origin, so the header has to be allowed explicitly.
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(auth_router)
app.include_router(projects_router)
app.include_router(versions_router)


def _note_for(request: AnalyzeRequest) -> str | None:
    if request.request_type == RequestType.WEBSITE:
        return None
    return (
        f"{request.request_type.value} requests use the website matrix in Round 2; "
        f"the {request.request_type.value} matrix is a Round 3 improvement."
    )


@app.post("/analyse", response_model=AnalyzeResponse)
async def analyse(request: AnalyzeRequest) -> AnalyzeResponse:
    logger.info("Analysing %s request (%d chars)", request.request_type.value, len(request.request_text))

    state = await run_in_threadpool(run_analysis, request)
    # Defensive: even if Rank failed, return a well-formed deterministic
    # response (spec §6 fallback) instead of a 500.
    slots = state.get("slot_results") or default_slot_results()
    completeness = state.get("completeness") or calculate_completeness(slots)
    response = AnalyzeResponse(
        points=state.get("points", []),
        slots=slots,
        completeness=completeness,
        brief=state.get("brief", []),
        checklist=state.get("checklist", []),
        questions=state.get("questions", []),
        lexicon_flags=state.get("lexicon_flags", []),
        audit_id="unavailable",
        note=_note_for(request),
    )

    try:
        response.audit_id = await run_in_threadpool(create_audit_entry, request, response)
    except Exception:
        logger.exception("Audit logging failed; returning the brief without an audit id")

    return response


@app.get("/health")
async def health() -> dict:
    return {"status": "ok", "service": "ScopeLens API"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
