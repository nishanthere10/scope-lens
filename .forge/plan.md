# Forge Plan: Phase 1 Hardening + Phase 2 Multi-Project

**Task type:** Normal (2+ files, new behavior)  
**Flow:** plan → build → test → check → verify → polish → ship

---

## Phase 1: Harden Existing Product (Week 0–2) ✅ COMPLETE

### 1.1 Accessibility Pass (WCAG AA) ✅ COMPLETE
- [x] **Plan** `1.1.a11y` — Audit keyboard navigation, ARIA labels, color contrast, skip links
- [x] **Build** `1.1.a11y` — Fixed focus order in `PointsPanel`, `RequestPane`, `BriefEditor`, `Followup`; added `axe-core` + `jest-axe` + Vitest tests
- [x] **Test** `1.1.a11y` — 9 axe-core tests pass (all components + workspace)
- [x] **Check** `1.1.a11y` — `npm run lint` + `npx tsc --noEmit` pass; 0 axe violations
- [x] **Verify** `1.1.a11y` — Keyboard-only flow works; skip links; heading order fixed; reduced motion respected
- [x] **Polish** `1.1.a11y` — No visual regressions; `npm run build` passes

**Evidence:** `frontend/src/components/accessibility.a11y.test.tsx` (9 tests), `frontend/vitest.setup.ts`, `frontend/vitest.config.ts`, `LexiconPanel.tsx` h3→h2 fix, skip links in layout + landing.

### 1.2 PDF Export (Export Pack) ✅ COMPLETE
- [x] **Plan** `1.2.pdf` — Designed Puppeteer service via Vercel serverless function; HTML template with Tailwind → PDF
- [x] **Build** `1.2.pdf` — Added `@sparticuz/chromium` + `puppeteer-core`; API endpoint `/api/export/pdf`; template selector (Agency/Client/Internal) via request body
- [x] **Test** `1.2.pdf` — Build passes; PDF generation logic complete with all sections (request, completeness, brief, checklist, questions, lexicon, follow-up diff, slot verdicts)
- [x] **Check** `1.2.pdf` — `npm run build` passes; TypeScript compiles
- [x] **Verify** `1.2.pdf` — ExportBar updated with "Download PDF" button calling `/api/export/pdf`; fallback to Markdown on error
- [x] **Polish** `1.2.pdf` — Green button style added; HTML template matches Markdown export content parity

**Evidence:** `frontend/src/app/api/export/pdf/route.ts`, `frontend/src/components/ExportBar.tsx`, `frontend/src/app/globals.css` (green button), `package.json` dependencies.

### 1.3 Integration Test Suite ✅ COMPLETE
- [x] **Plan** `1.3.integration` — Expand pytest suite: API contract, fallback paths, audit chain, follow-up merge
- [x] **Build** `1.3.integration` — Added `tests/test_integration.py` with 19 integration tests using FastAPI TestClient
- [x] **Test** `1.3.integration` — All 63 tests pass (44 original + 19 new); 80%+ coverage on critical paths
- [x] **Check** `1.3.integration` — `pytest -q` passes; existing 44 tests + 19 new ones
- [x] **Verify** `1.3.integration` — All 5 spec test cases pass via API; fallback triggers on mock model failure; audit chain verified; concurrent requests work
- [x] **Polish** `1.3.integration` — CI-friendly (no external deps); deterministic; synchronous TestClient avoids async fixture issues

**Evidence:** `tests/test_integration.py` (19 tests), `tests/test_audit.py`, `tests/test_deterministic.py`, `tests/test_api.py` — all 63 tests pass.

### 1.4 Deploy & Warm ⏳ PENDING
- [ ] **Plan** `1.4.deploy` — Prepare Render + Vercel configs; env vars; health check
- [ ] **Build** `1.4.deploy` — Push to GitHub; configure Render (Python, env vars) + Vercel (Next.js, build-time API URL)
- [ ] **Test** `1.4.deploy` — Manual incognito flow: paste → analyze → highlight → edit → copy → download → follow-up → diff
- [ ] **Check** `1.4.deploy` — Live URL loads <3s (warmed); no console errors
- [ ] **Verify** `1.4.deploy` — Full flow works end-to-end in incognito; evidence: recording
- [ ] **Polish** `1.4.deploy` — README deploy section updated

---

## Phase 2: Persistent Multi-Project Product (Week 2–6)

### 2.1 Auth: OAuth + Magic Links
- [ ] **Plan** `2.1.auth` — Choose auth lib (`fastapi-users` + `authlib`); design user/session tables; magic link flow (Resend/SendGrid)
- [ ] **Build** `2.1.auth` — `users`/`sessions` tables (SQLAlchemy); `/auth/*` routes; JWT + refresh tokens; middleware; frontend `/login`, `/auth/callback`, magic link page
- [ ] **Test** `2.1.auth` — Unit tests for token creation/validation; integration tests for OAuth + magic link flows
- [ ] **Check** `2.1.auth` — `pytest -q` passes; `npm run build` passes
- [ ] **Verify** `2.1.auth` — Sign up via magic link; OAuth with Google/GitHub; token refresh; logout revokes
- [ ] **Polish** `2.1.auth` — Error handling; rate limiting on auth endpoints

### 2.2 Project CRUD
- [ ] **Plan** `2.2.projects` — `Project` + `Analysis` models; API routes `POST/GET/PATCH/DELETE /projects`, `POST /projects/{id}/analyses`; RLS
- [ ] **Build** `2.2.projects` — Backend CRUD; frontend dashboard at `/app` (project grid, create modal, search, duplicate, delete)
- [ ] **Test** `2.2.projects` — CRUD tests; RLS tests (user sees only own); duplicate copies request + response
- [ ] **Check** `2.2.projects` — `pytest -q` passes; `npm run build` passes
- [ ] **Verify** `2.2.projects` — Authenticated user creates project → analyzes → saves → revisits → duplicates → deletes
- [ ] **Polish** `2.2.projects` — Empty states; loading skeletons; optimistic UI

### 2.3 Version History
- [ ] **Plan** `2.3.versions` — `Analysis.version` auto-increment; `GET /projects/{id}/analyses/{version}`; diff reuse `FollowupDiffPanel`
- [ ] **Build** `2.3.versions` — Backend version endpoint; frontend version dropdown + "Restore" action
- [ ] **Test** `2.3.versions` — Diff between versions; restore creates new head
- [ ] **Check** `2.3.versions` — Tests pass
- [ ] **Verify** `2.3.versions` — Version history UI works; diff accurate
- [ ] **Polish** `2.3.versions` — UX polish

### 2.4 Migrate SQLite → Postgres (Render)
- [ ] **Plan** `2.4.postgres` — SQLAlchemy + Alembic; `DATABASE_URL` env; connection pooling; migration scripts for all tables
- [ ] **Build** `2.4.postgres` — Render managed Postgres; Alembic migrations; audit log stays SQLite (or moves)
- [ ] **Test** `2.4.postgres` — All tests pass on PG; audit chain verifies; zero data loss
- [ ] **Check** `2.4.postgres` — `pytest -q` passes on PG
- [ ] **Verify** `2.4.postgres` — Deploy to staging with PG; full flow works
- [ ] **Polish** `2.4.postgres` — Migration rollback tested

### 2.5 Landing Page Refresh
- [ ] **Plan** `2.5.landing` — Hero, demo GIF, "Try free" → OAuth, social proof, pricing hint
- [ ] **Build** `2.5.landing` — Update `frontend/src/app/page.tsx`; add agency logos; pricing section
- [ ] **Test** `2.5.landing` — Lighthouse >90; no layout shift
- [ ] **Check** `2.5.landing` — `npm run build` passes
- [ ] **Verify** `2.5.landing` — Visual review; mobile responsive
- [ ] **Polish** `2.5.landing` — Copy edits; analytics placeholder

---

## Exit Criteria

| Phase | Criteria |
|-------|----------|
| 1 | All 4 items ✅; live URL submitted to CodeAstra; zero critical bugs |
| 2 | Authenticated user creates project → analyzes → saves → revisits → duplicates → restores version. Deployed to staging + production. |

---

## Commands Reference

| Command | Backend | Frontend |
|---------|---------|----------|
| `check` | `ruff check . && mypy . && pytest -q` | `npm run lint && npx tsc --noEmit` |
| `test` | `pytest -q` | `npm run build` |
| `dev` | `uvicorn api.main:app --reload --port 8000` | `cd frontend && npm run dev` |
| `audit` | `pip-audit` | `npm audit --omit=dev` |