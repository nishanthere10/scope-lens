# ScopeLens Comprehensive Product Audit — Execution Plan

## Objective
Produce six evidence-backed audit reports in `/docs/product-audit/` covering the current product state, technical architecture, competitor landscape, product opportunities, a 10/10 roadmap, and an executive summary.

---

## Current State Assessment (Completed)

**Codebase fully inspected.** Key findings:

| Area | Status | Evidence |
|------|--------|----------|
| **Backend (FastAPI + LangGraph)** | IMPLEMENTED | 4-node pipeline (Extract→Verify→Slot-check→Rank), deterministic fallbacks, quote-or-reject verification, 52-term lexicon, 12-slot matrix, blocker-weighted scoring, SQLite WAL + HMAC audit chain |
| **Frontend (Next.js 14 + TS + Tailwind)** | IMPLEMENTED | Landing (`/`) + workspace (`/app`), click-to-highlight, editable brief/checklist/questions with undo/redo, follow-up merge + diff, export pack (copy + Markdown download), elapsed-time loading state |
| **AI Integration (Groq gpt-oss-120b)** | IMPLEMENTED | JSON mode, temp 0, 25s timeout, one retry on invalid JSON, deterministic fallback when model unavailable |
| **Testing** | PARTIAL | 44 pytest tests (quote verification, lexicon, slots, scoring, brief, API contract, model retry/drop/fallback, audit chain). No Vitest. No integration tests. |
| **Deployment Config** | CONFIGURED | Render (API) + Vercel (frontend) configs ready; env vars documented; not yet deployed |
| **Auth/History** | NOT IMPLEMENTED | Explicitly out of scope for Round 2 — no login, no saved history |

**First-test contract verified:** `"Build a modern website quickly."` → 13.0%, 1/4 blockers, Deliverables confirmed, `modern` + `quickly` Unclear.

---

## Audit Execution Plan

### Phase 1: Current Product Audit (`01-current-product-audit.md`)
**Method:** Cross-reference `doc-codeastra.md` §4-§7 requirements against actual implementation.
**Deliverable:** Feature matrix with 9 columns per feature (name, expected, actual, files, functions, evidence, missing, recommended, priority).
**Key Features to Audit:**
1. Confirmed/Unclear/Missing classification → `api/agent.py:124-153`, `api/verify.py`
2. Verbatim quote verification → `api/verify.py:55-76`
3. Click-to-highlight evidence → `frontend/src/components/PointsPanel.tsx`, `RequestPane.tsx`
4. 12-slot website matrix → `api/slots.json`, `api/slots.py`
5. Blocker-weighted completeness → `api/score.py`
6. Vague-language detection → `api/lexicon.py`, `api/lexicon.json` (52 terms)
7. Ranked clarification questions → `api/brief.py:86-133`
8. Deterministic brief assembly → `api/brief.py:32-48`
9. Editable brief/checklist/questions → `frontend/src/components/BriefEditor.tsx`, `useAnalyzer.ts`
10. Copy functionality → `PointsPanel.tsx`, `ExportBar.tsx`
11. Markdown export → `ExportBar.tsx:29-90`
12. Follow-up merge + diff → `useAnalyzer.ts:169-181`, `Followup.tsx`
13. Change logs/diffs → `useAnalyzer.ts:39-58`, `FollowupDiffPanel`
14. SQLite audit log + HMAC → `api/audit.py`
15. LangGraph orchestration → `api/agent.py:180-197`
16. Model failure fallback → `api/extract.py:263-295`, `api/agent.py:156-166`

**Status assignment:** IMPLEMENTED / PARTIAL / UI ONLY / PLACEHOLDER / NOT IMPLEMENTED / BROKEN / UNVERIFIED

---

### Phase 2: Technical Architecture Audit (`02-technical-architecture-audit.md`)
**Method:** Inspect actual code, data flows, and configs.
**Coverage:**
- Frontend/backend separation (Next.js API routes vs FastAPI)
- API contracts (`AnalyzeRequest`/`AnalyzeResponse` in `api/models.py`, `frontend/src/lib/types.ts`)
- Runtime response guard (`frontend/src/lib/api.ts:28-45`)
- State management (React hooks in `useAnalyzer.ts`, no external state lib)
- Database design (SQLite schema in `api/audit.py:73-86`)
- Data persistence (append-only audit log, no user data)
- Agent orchestration (LangGraph StateGraph, 4 nodes)
- AI model reliability (Groq, timeout, retry, fallback)
- Background processing (none — synchronous request/response)
- Auth/session (none)
- File handling (none)
- Deployment architecture (Render + Vercel, `render.yaml`, `frontend/next.config.js`)

**Scalability risk analysis for proposed features:**
- Multiple saved projects → needs user table, project table, foreign keys
- Multiple briefs per user → versioning schema
- Client collaboration → realtime/sync layer
- PDF generation → headless Chrome or PDFKit
- External integrations → webhook/outbound queue

---

### Phase 3: Security & Reliability Audit (`02-technical-architecture-audit.md` section)
**Method:** Code inspection for vulnerability patterns.
**Checklist:**
- [ ] Auth bypasses (none — no auth)
- [ ] Authorization/project ownership (N/A)
- [ ] API exposure (`/analyse` public, `/health` public)
- [ ] Input validation (Pydantic on request, runtime guard on response)
- [ ] Prompt injection (model only proposes points; verification rejects non-verbatim)
- [ ] Secrets handling (env vars, `.env.example`, Render sync:false)
- [ ] Sensitive data storage (audit log stores hashes only, no request text)
- [ ] File upload security (none)
- [ ] XSS (React auto-escapes; `dangerouslySetInnerHTML` not used)
- [ ] Rate limiting (none — Render free tier only)
- [ ] Logging sensitive data (audit log explicitly excludes request text)
- [ ] Audit log integrity (HMAC-SHA256 chain, `verify_chain()` tested)
- [ ] Data deletion/retention (none implemented)
- [ ] Dependency vulnerabilities (check `requirements.txt` + `package.json` via `npm audit` / `pip-audit`)

**Separate confirmed vs theoretical.**

---

### Phase 4: Testing & Quality Assessment (`01-current-product-audit.md` section)
**Method:** Run existing tests, document coverage gaps.
**Commands:**
```bash
# Backend
cd C:\Users\kirti\Downloads\codeastra
python -m venv .venv && .venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python -m pytest -q

# Frontend
cd frontend && npm install && npm run build
```
**Report:** Tests discovered, passed, failed, skipped. Missing critical tests (integration, E2E, Vitest). Edge cases not covered (empty request, huge request, concurrent requests, model timeout, follow-up merge edge cases).

---

### Phase 5: Competitor Research (`03-competitor-research.md`)
**Method:** Web research on 10+ products. Use official docs, feature pages, pricing pages.
**Products:** ChatPRD, Productboard, Jira Product Discovery, Aha! Roadmaps, Miro, Bonsai, Dubsado, Qwilr, Linear, Notion.
**Per product:** Positioning, target customer, workflows, features, onboarding, workspace management, document generation, client communication, integrations, pricing.
**Output:** Table + specific patterns worth adapting (with URLs cited).

---

### Phase 6: Feature Opportunity Evaluation (`04-product-opportunity-analysis.md`)
**Method:** Score each proposed feature (A–Q) on: user problem, target user, product value, technical complexity, dependencies, data model changes, UX implications, implementation risks, priority, build timing (now/later/reject).
**Be critical:** Reject features that add complexity without clear differentiation.

---

### Phase 7: Differentiation Analysis (`04-product-opportunity-analysis.md` section)
**Answer 9 specific questions** with evidence from audit + competitor research.
**Recommend one primary initial customer segment** (freelancers / agencies / PMs / businesses).

---

### Phase 8: 10/10 Roadmap (`05-10-10-product-roadmap.md`)
**Four phases with exact features, dependencies, backend/frontend/db changes, testing, acceptance criteria, complexity, order.**
- Phase 1: Complete & stabilize existing product
- Phase 2: Persistent multi-project product
- Phase 3: Collaboration, FlowCanvas, intelligent scope management
- Phase 4: Integrations, analytics, advanced workflows

---

### Phase 9: UI/UX Assessment (`05-10-10-product-roadmap.md` section or separate)
**Inspect:** Information architecture, navigation, FTUE, analysis experience, requirement presentation, editing, responsive, accessibility, visual consistency, loading/error/empty states, dashboard potential.
**Reference:** Linear, Notion, Miro, modern SaaS patterns.

---

### Phase 10: Report Generation
**Write all 6 reports to `/docs/product-audit/`:**
1. `01-current-product-audit.md`
2. `02-technical-architecture-audit.md`
3. `03-competitor-research.md`
4. `04-product-opportunity-analysis.md`
5. `05-10-10-product-roadmap.md`
6. `06-executive-summary.md`

**Final deliverable:** Concise executive briefing (5 answers).

---

## Validation Plan
- Each report cites actual file paths, function names, line numbers
- No invented implementation status
- No fabricated test results or competitor capabilities
- Facts / assumptions / recommendations clearly distinguished
- External research cited with URLs

---

## Open Questions for User — RESOLVED

1. **Competitor research depth:** Use web search for current pricing/feature details → **Web search (confirmed)**
2. **Test execution:** Run `pytest` and `npm run build` → **Static analysis only (confirmed)**
3. **Scope of "production-grade":** Target segment → **Software agencies (confirmed)**
4. **FlowCanvas priority:** Visual requirement mapping → **Phase 3 (confirmed)**
5. **Auth approach:** When adding accounts → **OAuth + magic links (confirmed)**

---

## Next Step
Await user confirmation on open questions, then execute Phase 1–4 in parallel (code inspection complete), then Phases 5–10 sequentially.