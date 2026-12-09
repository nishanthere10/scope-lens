# ScopeLens

Paste a vague client request. Get back a quote-verified brief, a blocker-weighted completeness score, the decisions still missing, and the exact questions that unblock the build.

Built for **CodeAstra India 2026, Round 2** (team *Breaking Good*, solo).

- **Live:** https://scopelens-app.antideploy.app (hosted on Antideploy + Neon Postgres)
- **Landing:** `/` — open the analyzer directly (**Open analyzer** → `/app`, no sign-in) or **Log in** (`/login`) to save projects
- **Workspace:** `/app` — paste, analyse, highlight, edit, follow up, and export
- **Projects:** `/app/dashboard` — saved briefs, numbered versions, side-by-side diffs, and restores
- **Health:** `/health` → `{"status": "ok", "service": "ScopeLens API"}`

## What it does

1. Paste a project request (the website matrix is live in Round 2).
2. Every extracted point is sorted into **Confirmed / Unclear / Missing**, with a **verbatim quote** for every Confirmed and Unclear point.
3. Select a point to highlight the exact source span in the request.
4. See a **blocker-weighted completeness score** with a per-category breakdown.
5. Review every vague term and **the decision it leaves open** in one panel.
6. Read a **deliverables checklist** and **5–8 ranked client questions**.
7. **Edit** the brief, checklist, and questions in place.
8. **Merge a client follow-up**: paste their answers, re-run the same pipeline, and see a change log of which slots flipped and what is still open.
9. **Copy** each output separately or **download** everything as Markdown (with server-side PDF export supported when Chromium is available).
10. **Sign in** with a magic link (or Google/GitHub when OAuth credentials are configured) and **save the analysis into a project** — saving the edited brief rather than the raw model response.
11. **Compare versions**: every save is numbered, and any two versions can be diffed.
12. **Restore** an earlier version (adds a new head without rewriting version history).

Sign in to keep projects, versions, and restores. The HMAC-chained audit trail covers every analysis, signed in or not.

## How it works

The model proposes; deterministic code decides.

```
POST /analyse ──► LangGraph: Extract ──► Verify ──► Slot-check ──► Rank ──► brief
                                  │           │            │           │
                                Groq       quote-or-    52-term     blocker-
                            gpt-oss-120b   reject +     lexicon     weighted
                            (JSON, temp 0) spans        flags       score
```

- `api/verify.py` — quote-or-reject: case/whitespace-insensitive matching that returns the exact original substring plus its character span.
- `api/lexicon.py` — word-boundary vague-language detection; hits become `Unclear` points and name the open decision.
- `api/slots.py` — the 12-slot website matrix (`api/slots.json`), validated at startup.
- `api/score.py` — blocker-weighted completeness (blockers ×3, other scope/deadline ×2, content/style/budget ×1).
- `api/brief.py` — brief, checklist, and questions assembled by code from the slot verdicts, never by the model.
- `api/audit.py` — append-only audit log in the application database, chained with HMAC-SHA256; no readable request text is stored.
- `api/db.py` & `api/config.py` — one `DATABASE_URL` for runtime (SQLite locally, pooled Postgres in production) with optional `DATABASE_URL_UNPOOLED` for Alembic DDL migrations; Alembic (`alembic/`) is the only schema authority.
- `api/agent.py` — the four-node LangGraph pipeline.
- `api/extract.py` — Groq extraction (JSON mode, temperature 0), one retry on invalid output, a 25s request budget, and a deterministic fallback.
- `api/auth.py` — magic-link auth (Resend or relay, with local debug links outside production), optional OAuth, JWT access tokens, and rotating refresh tokens.
- `api/projects.py` & `api/versions.py` — owned project CRUD, versioned saves, and non-destructive restores.
- `frontend/src/lib/api.ts` — runtime response guard (Pydantic validates inbound; the client rejects malformed responses before rendering).

If `GROQ_API_KEY` is absent, the model times out, or the model output is unusable, the API still returns the slot checklist, lexicon flags, and verified deterministic points — the UI never shows a blank result.

## Measured results

Five spec cases, real API, first run of the day (single request at a time):

| # | Request | Score | Blockers | Confirmed slots | Time |
|---|---|---|---|---|---|
| 1 | `Build a modern website quickly.` | 13.0% | 1/4 | Deliverables | 5.1s |
| 2 | 5-page dental site, launch 15 March | 39.1% | 3/4 | Deliverables, Pages, Deadline | 4.0s |
| 3 | `make an app for my shop, simple, launch soon` | 13.0% | 1/4 | Deliverables (app note) | 3.2s |
| 4 | Hinglish bakery site, `jaldi` | 26.1% | 2/4 | Deliverables, Pages | 3.4s |
| 5 | Hinglish, `next month`, budget later | 13.0% | 1/4 | Deliverables (deadline Unclear) | 0.7s\* |

\*Case 5 hit the deterministic fallback in that run; the rules now surface `next month` as `Unclear` instead of `Missing`. With a live model the result can add more points. The first case is contract-tested and always lands on `13.0%`, `1/4` blockers, with `modern` and `quickly` marked `Unclear`.

## Stack

- **Frontend:** Next.js 14.2 (App Router), TypeScript strict, Tailwind CSS 3.4, custom runtime proxy server (`frontend/server.js`).
- **Backend:** FastAPI + Pydantic v2 (`main.py` → `api/main.py`).
- **Pipeline:** LangGraph `StateGraph` (`Extract → Verify → Slot-check → Rank`).
- **LLM:** Groq `openai/gpt-oss-120b` via the OpenAI-compatible API (`JSON` mode, temperature `0`; override via `GROQ_MODEL`).
- **Database:** SQLAlchemy 2.0 + Alembic migrations — SQLite in WAL mode locally, Neon Postgres (`psycopg` v3) in production.

## Run it locally

### 1. Environment

Copy `.env.example` to `.env` (never commit `.env`) and fill in any keys you want enabled:

- `GROQ_API_KEY` — optional locally (deterministic fallback still runs if omitted)
- `DATABASE_URL` — defaults to `sqlite:///./scopelens.db`, or set your Postgres / Neon pooled URL (and `DATABASE_URL_UNPOOLED` for direct Alembic migrations)
- `RESEND_API_KEY` — optional locally (without it, magic-link requests return `debug_link` in dev mode)

### 2. Backend (Python 3.12+)

```bash
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt   # Windows PowerShell
# source .venv/bin/activate && pip install -r requirements.txt   # macOS/Linux

.venv/Scripts/uvicorn main:app --reload --port 8000
```

### 3. Frontend (Node 20+)

```bash
cd frontend
npm install
cp .env.example .env.development.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

`.env.development.local` is read by `next dev` only, so a production build never bakes a local address into the browser bundle.

Open `http://localhost:3000` and click **Open analyzer** (or **Log in** to test project saving).

## Test & verify

```bash
# Backend checks & tests
.venv/Scripts/ruff check .
.venv/Scripts/mypy api start_container.py
.venv/Scripts/python -m pytest -q

# Frontend checks, unit/a11y tests & production build
cd frontend
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

- **Backend suite:** `151` pytest tests (`143` SQLite + `8` Postgres-only in `tests/test_postgres.py`) covering quote verification, lexicon word-boundaries, slot data, scoring, brief assembly, the API contract (including the first spec case), deterministic date/budget/page rules, relative deadlines, follow-up merging, model retry/downgrade/drop paths, HMAC audit-chain integrity and tamper detection, magic links, OAuth state, refresh rotation, project CRUD, ownership isolation, version history, and restore.
- **Frontend suite:** `38` Vitest tests across `7` test files, including auth token refresh guards, diff calculation, unauthenticated save guard, and `axe-core` accessibility checks across `/`, `/login`, `/app`, and `/app/dashboard`.

### Running the suite against Postgres

The tests are dialect-agnostic. Point `SCOPELENS_TEST_DATABASE_URL` at an isolated Postgres database (never a production database, as test fixtures reset tables) and every test runs in its own throwaway schema:

```bash
docker run -d --name scopelens-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=scopelens -p 55432:5432 postgres:16

# Windows PowerShell
$env:SCOPELENS_TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:55432/scopelens"
.venv/Scripts/python -m pytest -q
```

The first spec case contract always verifies as:

```
"Build a modern website quickly." -> 1 of 12 confirmed (deliverables),
"modern" and "quickly" Unclear, everything else Missing, score 13.0%.
```

## Deploy

### Antideploy (unified container — live setup)

ScopeLens ships to [Antideploy](https://antideploy.com) as a single unified container (`Dockerfile` + `start_container.py`) so both the frontend and API fit within one application and share one origin with zero CORS preflights:

- `start_container.py` boots `uvicorn main:app` on `127.0.0.1:8000` (which runs `alembic upgrade head` on startup; fatal in `production` if migrations fail), waits for `/health`, and starts `frontend/server.js` on `0.0.0.0:$PORT` with `API_ORIGIN=http://127.0.0.1:8000`.
- `frontend/server.js` proxies `/analyse`, `/health`, `/auth/*` (excluding Next.js's `/auth/callback` page), and `/projects/*` to `API_ORIGIN` at runtime.
- Application metadata lives in `.antideploy.json`; deploy credentials stay outside the repo in `~/.antideploy/config.json`.

Required environment variables in production:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Pooled Postgres connection string (normalised to `postgresql+psycopg://`) |
| `DATABASE_URL_UNPOOLED` | Direct Postgres URL used by Alembic DDL migrations when `DATABASE_URL` is pooled |
| `GROQ_API_KEY` | Groq API key (without it, deterministic fallback still answers) |
| `RESEND_API_KEY` | Resend (or relay) key for magic-link delivery (`RESEND_API_URL` / `EMAIL_FROM` / `SCOPELENS_FROM_EMAIL` optional) |
| `SCOPELENS_JWT_SECRET` | 32+ byte secret for JWT access tokens |
| `SCOPELENS_HMAC_SECRET` | 32+ byte secret for the HMAC audit chain (rotating invalidates verification of prior entries) |
| `SCOPELENS_ENV` | `production` |
| `SCOPELENS_API_URL` | Public URL (`https://scopelens-app.antideploy.app`) for OAuth `redirect_uri` generation |
| `SCOPELENS_FRONTEND_URL` | Public URL used in magic-link & OAuth callback redirects |
| `SCOPELENS_CORS_ORIGINS` | Allowed origin(s) for direct API access |
| `API_ORIGIN` | `http://127.0.0.1:8000` inside the unified container (or the separate API URL if split) |
| `SCOPELENS_CHROMIUM_SERVERLESS` | `1` to enable `@sparticuz/chromium` fallback resolution for `/api/export/pdf` |

Do **not** bundle `.env` or `frontend/.env.development.local` in deploy archives (`.dockerignore` excludes them).

### Render + Split Services (alternative)

`render.yaml` defines the standalone Python API service (`main:app`, `Procfile`, `alembic upgrade head && uvicorn main:app`) alongside a Postgres database, which can pair with `frontend/server.js` or `frontend/next.config.js` (`API_ORIGIN` pointing at the Render service URL).

### Rollback notes

- **Schema:** Migrations include downgrades (`alembic downgrade -1`); take a database backup first before downgrading.
- **Audit chain:** `SCOPELENS_HMAC_SECRET` verifies every historical entry; do not rotate it casually.

## Data provenance

- The authentic Round 1 artifacts (`scopelens-website-slots-v1.json`, `scopelens-lexicon-v1.json`) were not available at build time, so `api/slots.json` and `api/lexicon.json` reconstruct the Round 1 structure (12 slots with blockers `deliverables`/`pages`/`features`/`deadline`, plus 52 vague-language terms) with startup schema validation.
- The first-test verdicts are deterministic and covered by contract tests.

## Disclosure

- The extractor uses **Groq `openai/gpt-oss-120b`** (JSON mode, temperature `0`); `GROQ_MODEL` is configurable.
- The brief, checklist, questions, completeness score, and change log are assembled by **deterministic code**, never written by the model.
- Code was written with **AI assistance**; the builder can explain every part.
- The audit log stores HMAC chains and metadata, **not readable request text**.
