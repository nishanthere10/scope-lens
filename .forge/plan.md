# Forge Plan: Phase 1 Hardening + Phase 2 Multi-Project

**Task type:** Risky (auth, DB schema, migrations)  
**Flow:** plan → build → test → check → verify → polish → ship

**Status:** Phase 1 + Phase 1.5 complete. Phase 2 in progress (2.4a → 2.1 → 2.2 → 2.3 → 2.4b → 2.5).
**Detailed plan:** `C:\Users\kirti\.opencode\plan\scopelens-phase2.md`
**Deploy (1.4) deferred by the user** on 2026-12-07.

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

### 1.4 Deploy & Warm ⏸️ DEFERRED BY USER
- [ ] **Plan** `1.4.deploy` — Prepare Render + Vercel configs; env vars; health check
- [ ] **Build** `1.4.deploy` — Push to GitHub; configure Render (Python, env vars) + Vercel (Next.js, build-time API URL)
- [ ] **Test** `1.4.deploy` — Manual incognito flow: paste → analyze → highlight → edit → copy → download → follow-up → diff
- [ ] **Check** `1.4.deploy` — Live URL loads <3s (warmed); no console errors
- [ ] **Verify** `1.4.deploy` — Full flow works end-to-end in incognito; evidence: recording
- [ ] **Polish** `1.4.deploy` — README deploy section updated

> **Deferred 2026-12-07:** the user asked to skip deployment and focus on the remaining
> Phase 2 features. The Render/Vercel configs are still updated (Step 5) so the repo is
> deploy-ready when the user returns to it.

---

## Phase 1.5: Baseline Repair ✅ COMPLETE

Phase 1's work was **staged but never committed** (one commit existed: `d44f057`), the PDF
export called the API origin instead of the Next route, and the documented `check` commands
(`ruff`, `mypy`, `npm run lint`) could not run. This step made the tree trustworthy.

- [x] **Plan** `1.5.baseline` — Run every gate; record what actually passes vs. what is claimed
- [x] **Build** `1.5.baseline` — Committed the 96 staged Phase 1 files; fixed the PDF URL, the
      no-op `requestType` ternary, the `@sparticuz/chromium` serverless-only browser resolution
      (added a local Chrome/Edge fallback), the duplicate `#main` skip link, the `flowmead.html`
      scratch prototype (relocated to `docs/design-reference/`), and the `*.pdf` gitignore gap
- [x] **Test** `1.5.baseline` — `pytest -q` → 63 passed (no more `asyncio_mode` warning)
- [x] **Check** `1.5.baseline` — `ruff check .` → 0; `mypy api` → 0; `npm run lint` → 0;
      `npx tsc --noEmit` → 0; `npx vitest run` → 9 passed; `npm run build` → 0
- [x] **Verify** `1.5.baseline` — `POST /api/export/pdf` → HTTP 200, `application/pdf`,
      117 KB, `%PDF-` header + `%%EOF` trailer, 3 pages of correctly extracted text
- [x] **Polish** `1.5.baseline` — Added `pyproject.toml` (ruff/mypy config), `requirements-dev.txt`,
      `frontend/.eslintrc.json`; dropped the pytest-9-incompatible `pytest-asyncio` pin

**Evidence:** `frontend/src/lib/pdf-browser.ts`, `frontend/src/app/api/export/pdf/route.ts`,
`frontend/src/components/ExportBar.tsx`, `pyproject.toml`, `requirements-dev.txt`,
`frontend/.eslintrc.json`, `api/extract.py` + `api/lexicon.py` (enum-typed `PointSource`).

---

## Phase 2: Persistent Multi-Project Product (Week 2–6)

**Build order note:** the Postgres/DDL work (2.4) runs **first** as the foundation for auth
(2.1) and projects (2.2). Building auth on raw `sqlite3` and migrating afterwards would mean
writing every query twice. `audit_log`'s HMAC chain bytes stay identical so the existing
tamper/reorder tests keep guarding it.

### 2.4a DB Foundation: SQLAlchemy 2.0 + Alembic + `DATABASE_URL`
- [x] **Plan** `2.4a.db` — Engine/session layout; `DATABASE_URL`; Alembic as the only schema authority
- [x] **Build** `2.4a.db` — `api/db.py`, `api/db_models.py`, `alembic.ini`, `alembic/env.py`,
      `alembic/versions/0001_initial_schema.py`; unified `audit_log` into the same database
- [x] **Test** `2.4a.db` — `tests/test_db.py`: 11 tests — migrations apply/idempotent,
      downgrade+re-upgrade round trip, models-vs-migrations drift check, legacy chain carry-over
- [x] **Check** `2.4a.db` — `ruff check .` → 0; `mypy api` → 0; `pytest -q` → **74 passed**
- [ ] **Verify** `2.4a.db` — `alembic upgrade head` + full suite against a live Docker Postgres 16
      (deferred by the user: "don't run docker now, we will run it later")
- [x] **Polish** `2.4a.db` — `alembic downgrade base` round-trip; pooling config; advisory lock so
      concurrent analyses cannot fork the audit chain

### 2.1 Auth: OAuth + Magic Links
- [x] **Plan** `2.1.auth` — Custom sync SQLAlchemy auth (not `fastapi-users`: its SQLAlchemy adapter
      is async-only, which conflicts with the sync `TestClient` suite). Tables: `users`,
      `refresh_tokens`, `magic_links`, `oauth_states`
- [x] **Build** `2.1.auth` — `api/auth.py`; `/auth/*` routes; JWT access (15 min) + rotating refresh;
      magic link (15 min, single-use, hashed); Google/GitHub OAuth with server-side `state`;
      `require_user` dependency; `frontend/src/lib/auth.ts`, `/login`, `/auth/callback`
- [x] **Test** `2.1.auth` — `tests/test_auth.py`: 36 tests — token issue/validate/expiry, magic-link
      single-use + expiry, refresh rotation, logout revocation, OAuth state (unknown/replayed/
      wrong-provider), user enumeration; `frontend/src/lib/auth.test.ts` (8) + `login.a11y.test.tsx` (5)
- [x] **Check** `2.1.auth` — `ruff check .` → 0; `mypy api` → 0; `pytest -q` → **110 passed**;
      `npm run lint` → 0; `npx tsc --noEmit` → 0; `npx vitest run` → **22 passed**; `npm run build` → 0
- [x] **Verify** `2.1.auth` — Live against uvicorn: magic link → 202 → verify → tokens → `/auth/me`
      → 200; refresh rotates (old token → 401); logout → 204 then refresh → 401; link replay → 400;
      `/auth/me` without bearer → 401; unconfigured OAuth → 503. Frontend `/login` → 200 with the
      form rendered; `/app/dashboard` and `/auth/callback` → 200
- [x] **Polish** `2.1.auth` — Rate limiting on auth endpoints (per caller + per mailbox);
      unconfigured providers return 503, never crash; HS256 keys under 32 bytes refused in production;
      OAuth tokens travel in the URL fragment so they stay out of server logs; `Authorization`
      added to the CORS allow-list

> **Note:** OAuth is implemented directly against the Google/GitHub endpoints with `httpx` rather
> than through Authlib — one fewer dependency, fully synchronous, and the state check (the part
> that actually matters for CSRF) is ours. PKCE is not used: these are confidential clients whose
> code can only be redeemed with the server-held client secret.


### 2.2 Project CRUD
- [x] **Plan** `2.2.projects` — `projects` + `analyses` models; every query scoped by `user_id`
- [x] **Build** `2.2.projects` — `api/projects.py`; `POST/GET/PATCH/DELETE /projects`,
      `POST/GET /projects/{id}/analyses`, `POST /projects/{id}/duplicate`;
      dashboard at `/app/dashboard`
- [x] **Test** `2.2.projects` — `tests/test_projects.py`: 33 tests — CRUD, search, ownership
      isolation (8 cases), duplicate, version numbering; `frontend/src/lib/diff.test.ts` (6),
      `frontend/src/components/projects.a11y.test.tsx` (4)
- [x] **Check** `2.2.projects` — `ruff check .` → 0; `mypy api` → 0; `pytest -q` → **143 passed**;
      `npm run lint` → 0; `npx tsc --noEmit` → 0; `npx vitest run` → **32 passed**; `npm run build` → 0
- [x] **Verify** `2.2.projects` — Live against uvicorn: create → 201; save analysis → v1, v2;
      read → 2 versions, latest v2; search → hit; rename → 200; duplicate → "(copy)" with all
      versions; delete → 204 then 404. A second user's read/save of the project → 404, and their
      project list is empty. `/app/dashboard` → 200 with the grid shell rendered
- [x] **Polish** `2.2.projects` — Empty/loading/error states; debounced search; `Save to project`
      in the analyzer keeps the *edited* brief, not the raw response

### 2.3 Version History
- [x] **Plan** `2.3.versions` — `analyses.version` auto-increment; restore creates a new head
- [x] **Build** `2.3.versions` — `api/versions.py`; `GET /projects/{id}/analyses/{version}`;
      `POST /projects/{id}/analyses/{version}/restore`; extracted `buildDiff` into
      `frontend/src/lib/diff.ts` so the version diff and the follow-up diff share one implementation
- [x] **Test** `2.3.versions` — Version list, diff accuracy, restore semantics (6 backend cases +
      6 diff unit tests)
- [x] **Check** `2.3.versions` — Tests green (same gate as 2.2)
- [x] **Verify** `2.3.versions` — Live: read v1 → 200; restore v1 → 201 as **v3** with v1's content
      and v2 untouched; the version list reads [(1, first), (2, second), (3, first)]
- [x] **Polish** `2.3.versions` — `FollowupDiffPanel` reused for the version comparison (its
      heading and labels are now overridable); the restore button is disabled on the latest version


### 2.4b Postgres Deployment Config
- [x] **Plan** `2.4b.pg` — `render.yaml` Postgres service + `DATABASE_URL`; migration step on deploy
- [x] **Build** `2.4b.pg` — `render.yaml` service + env vars; `DATABASE_URL` wiring (`main.py`, `Procfile`)
- [ ] **Test** `2.4b.pg` — Suite green against Postgres (`tests/test_postgres.py` skipped locally; Docker Desktop not running)
- [ ] **Check** `2.4b.pg` — `pytest -q` green on PG (pending Docker or managed PG URL)
- [ ] **Verify** `2.4b.pg` — Deferred with 1.4 (no live deploy this session)
- [x] **Polish** `2.4b.pg` — Rollback path documented (`README.md`)

### 2.5 Landing Page Refresh
- [x] **Plan** `2.5.landing` — Agency-focused hero, "Save & revisit projects" value prop,
      dual CTA (`/app` primary no-login entry + `/login` for saved projects), proof, pricing hint
- [x] **Build** `2.5.landing` — `frontend/src/app/page.tsx`
- [x] **Test** `2.5.landing` — `landing.a11y.test.tsx` + `SaveToProject.test.tsx` green; 38 Vitest tests pass
- [x] **Check** `2.5.landing` — `next lint` (0 warnings), `tsc --noEmit`, `npm run build` green
- [ ] **Verify** `2.5.landing` — Live visual review pending 1.4 deployment
- [x] **Polish** `2.5.landing` — Copy edits; analytics `data-analytics` hooks; lint warnings cleared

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