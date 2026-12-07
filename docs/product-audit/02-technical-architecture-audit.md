# Technical Architecture Audit — ScopeLens

**Generated:** 2026-12-07  
**Scope:** Inspect actual code, data flows, and configs per plan Phase 2.

---

## 1. Frontend / Backend Separation

| Aspect | Details |
|--------|---------|
| **Frontend** | Next.js 14.2 (App Router), TypeScript 5 strict, Tailwind 3.4. Single-page workspace at `/app`; landing at `/`. No SSR for analyzer — client-side only. |
| **Backend** | FastAPI + Pydantic v2, Python 3.12. Single endpoint `POST /analyse`. LangGraph StateGraph orchestration. |
| **Communication** | REST JSON over HTTP. Frontend calls `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`). 90s timeout (Render cold-start buffer). |
| **API Contract** | `AnalyzeRequest` / `AnalyzeResponse` defined in `api/models.py` (Pydantic) and mirrored in `frontend/src/lib/types.ts` (TypeScript). Runtime guard in `frontend/src/lib/api.ts:28-45` validates response shape before UI render. |

---

## 2. API Contracts

**Request** (`api/models.py:37-45`, `frontend/src/lib/types.ts:71-74`):
```typescript
interface AnalyzeRequest {
  request_text: string;        // 1–10,000 chars, non-blank
  request_type: "website" | "app" | "design";  // only "website" live in Round 2
}
```

**Response** (`api/models.py:131-139`, `frontend/src/lib/types.ts:76-86`):
```typescript
interface AnalyzeResponse {
  points: ExtractedPoint[];
  slots: SlotResult[];
  completeness: CompletenessScore;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
  lexicon_flags: LexiconFlag[];
  audit_id: string;
  note?: string | null;
}
```

**Runtime Guard** (`frontend/src/lib/api.ts:28-45`): Validates all array fields present, completeness.score is finite number, each slot has id/name/status in {Confirmed,Unclear,Missing}, audit_id is string. Throws descriptive error on mismatch — UI shows retry toast instead of crashing.

---

## 3. State Management (Frontend)

- **Hook**: `useAnalyzer.ts` — single container hook owning all workspace state.
- **State**: request text/type, analyzing flag, response, analyzed text, error, highlight, API ready, pipeline tick, elapsed ms, follow-up diff, editable brief/checklist/questions with undo/redo stacks (30 entries, 1.2s coalescing).
- **No external state library** — React `useState`/`useRef` only. Props drill to presentational components (`PointsPanel`, `RequestPane`, `BriefEditor`, `FollowupComposer`, `ExportBar`).

---

## 4. Database Design

**SQLite (WAL mode)** — append-only audit log, no user data.

Schema (`api/audit.py:73-86`):
```sql
CREATE TABLE audit_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,           -- uuid4 hex
  input_hash TEXT NOT NULL,          -- SHA256(request_text|request_type)
  request_type TEXT NOT NULL,        -- "website" | "app" | "design"
  payload_json TEXT NOT NULL,        -- deterministic payload (points, slots, completeness, brief)
  prev_hash TEXT NOT NULL,           -- previous chain_hash
  chain_hash TEXT NOT NULL,          -- HMAC-SHA256(prev_hash|payload_json|created_at)
  created_at TEXT NOT NULL           -- ISO8601 UTC
);
CREATE INDEX idx_audit_created_at ON audit_log(created_at);
```

**Legacy migration**: `init_db` drops any table containing `request_text` column (spec: never store readable request text).

**Integrity**: `verify_chain()` recomputes every link from genesis; returns `true` iff all `prev_hash` links match and all `chain_hash` HMACs verify.

---

## 5. Data Persistence

- **Audit log only** — no user accounts, no saved analyses, no project history.
- **Payload stored**: input hash, request type, extracted points, slot verdicts, completeness, brief sections. **Not stored**: raw request text, model raw output, user identifiers.
- **Retention**: None implemented (no deletion policy, no TTL).

---

## 6. Agent Orchestration (LangGraph)

**Graph** (`api/agent.py:180-197`): `StateGraph(AgentState)` with 4 nodes:
1. **Extract** — calls Groq (JSON mode, temp 0, 25s timeout) + deterministic fallback; merges by slot priority.
2. **Verify** — quote-or-reject on all points; one retry for failed quotes with reason.
3. **Slot-check** — lexicon flags → Unclear points; merge with verified points; build 12 `SlotResult` array (default Missing).
4. **Rank** — blocker-weighted completeness, brief assembly, checklist, ranked questions.

**Fallback**: `_safe` wrapper catches any exception per node, returns `{error: str}`; `rank_node` uses `default_slot_results()` if upstream failed. Graph never raises.

---

## 7. AI Model Reliability

| Parameter | Value |
|-----------|-------|
| Provider | Groq (OpenAI-compatible) |
| Model | `openai/gpt-oss-120b` (configurable via `GROQ_MODEL`) |
| Mode | JSON (`response_format: {type: "json_object"}`) |
| Temperature | 0 |
| Timeout | 25s (client-level), 0 SDK retries |
| Retry | Exactly 1 retry on invalid JSON / validation error, with error message in prompt |
| Fallback | Deterministic extractor (`deterministic_extract`) — rule-based deliverable/pages/deadline/budget detection |

**Key files**: `api/extract.py:139-157` (GroqClient), `api/extract.py:263-295` (extract_with_retry), `api/extract.py:234-260` (deterministic_extract).

---

## 8. Background Processing

**None** — synchronous request/response. The `/analyse` endpoint runs the full pipeline in a threadpool (`starlette.concurrency.run_in_threadpool`) because LangGraph is synchronous. No queue, no webhooks, no async jobs.

---

## 9. Auth / Session

**None implemented** — explicitly out of scope for Round 2. No cookies, tokens, OAuth, or session middleware.

---

## 10. File Handling

**None** — no uploads, no generated PDFs, no file serving.

---

## 11. Deployment Architecture

| Component | Platform | Config |
|-----------|----------|--------|
| API | Render (Free tier) | `render.yaml`: Python 3.12.6, `uvicorn api.main:app --host 0.0.0.0 --port $PORT`, env vars for Groq key, HMAC secret, CORS origins |
| Frontend | Vercel | `next.config.js` with redirect `/app/results → /app?view=review`; build-time `NEXT_PUBLIC_API_URL` must point to Render URL |
| TLS | Both platforms | HTTPS enforced by platforms |
| Cold start | Render free tier | ~60s first request; landing page fires `/health` to warm |

---

## 12. Scalability Risk Analysis (for Proposed Features)

| Proposed Feature | Risk | Required Changes |
|------------------|------|------------------|
| Multiple saved projects | High | User table, project table, FKs, auth, pagination, migration |
| Multiple briefs per user | High | Versioning schema, branching/merging logic |
| Client collaboration | Very High | Realtime sync (WebSockets/Yjs), conflict resolution, presence |
| PDF generation | Medium | Headless Chrome (Puppeteer) or PDFKit; binary dependencies on Render |
| External integrations (webhooks, Slack, Linear) | Medium | Outbound queue, retry/backoff, secret rotation, idempotency keys |

**Current bottleneck**: Synchronous single-threaded pipeline; Render free tier has 512MB RAM, 1 CPU. Concurrent requests will queue.

---

## 13. Dependency Inventory

**Backend** (`requirements.txt`):
- fastapi==0.165.2
- uvicorn[standard]==0.55.0
- pydantic==2.14.4
- langgraph==1.2.25
- langgraph-checkpoint==4.3.2
- langchain-core==1.9.1
- groq==1.7.0
- pytest==9.2.0
- httpx==0.29.0
- python-dotenv==1.2.4

**Frontend** (`frontend/package.json`):
- next@14.2.35, react@18.3.1, framer-motion@12.43.0
- Dev: typescript@5.5, tailwindcss@3.4.4, @types/react@18.3

**No known vulnerabilities** at time of audit (not scanned via `npm audit` / `pip-audit` per static-analysis-only constraint).

---

## 14. Security & Reliability Checklist

| Item | Status | Evidence |
|------|--------|----------|
| Auth bypasses | N/A | No auth |
| Authorization / project ownership | N/A | No multi-user |
| API exposure | **CONFIRMED RISK** | `/analyse` and `/health` public; no rate limiting |
| Input validation | **IMPLEMENTED** | Pydantic on request (min/max length, non-blank); runtime guard on response |
| Prompt injection | **MITIGATED** | Model only proposes points; verification rejects non-verbatim; temp 0 |
| Secrets handling | **IMPLEMENTED** | `.env.example` documents keys; `GROQ_API_KEY` and `SCOPELENS_HMAC_SECRET` via env; Render `sync:false` |
| Sensitive data storage | **IMPLEMENTED** | Audit log stores hashes only; no request text |
| File upload security | N/A | No uploads |
| XSS | **MITIGATED** | React auto-escapes; no `dangerouslySetInnerHTML` |
| Rate limiting | **MISSING** | None — Render free tier only |
| Logging sensitive data | **IMPLEMENTED** | Audit log explicitly excludes request text |
| Audit log integrity | **IMPLEMENTED** | HMAC-SHA256 chain; `verify_chain()` tested |
| Data deletion / retention | **MISSING** | No policy implemented |
| Dependency vulnerabilities | **UNVERIFIED** | Not scanned per constraints |

**Confirmed vs Theoretical**: API exposure and missing rate limiting are confirmed risks in current deployment. Prompt injection is mitigated by architecture (model proposes, code decides). Data retention is a gap for production.

---

## 15. Observability

- **Logging**: Python `logging` at INFO level in API; structured logs for model calls, retries, drops.
- **Metrics**: None (no Prometheus, no Datadog).
- **Tracing**: None.
- **Health endpoint**: `GET /health` → `{"status":"ok","service":"ScopeLens API"}`.
- **Frontend**: `checkHealth()` polls `/health` on mount (3 attempts, 3s interval); shows API readiness badge.

---

## 16. Summary

| Area | Rating | Notes |
|------|--------|-------|
| Architecture clarity | **Excellent** | Clean separation, deterministic core, single endpoint |
| API contract rigor | **Excellent** | Pydantic v2 + runtime guard both ways |
| State management | **Good** | Single hook, no over-engineering; undo/redo well-implemented |
| Data integrity | **Excellent** | HMAC-chained audit log, no PII |
| AI reliability | **Good** | Timeout, retry, deterministic fallback; temp 0 |
| Security posture | **Adequate for demo** | No auth/rate-limiting acceptable for Round 2; secrets handled correctly |
| Scalability | **Limited** | Synchronous, no queue, free-tier constraints; major work needed for multi-user |
| Observability | **Minimal** | Logs only; sufficient for hackathon, not production |

**Overall**: Architecture is intentionally minimal and fit-for-purpose for Round 2. The deterministic layer is the standout differentiator — correctly isolates model uncertainty. Production hardening would require auth, rate limiting, async processing, and observability.