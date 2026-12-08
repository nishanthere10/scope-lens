# ScopeLens

Paste a vague client request. Get back a quote-verified brief, a blocker-weighted
completeness score, the decisions still missing, and the exact questions that
unblock the build.

Built for **CodeAstra India 2026, Round 2** (team *Breaking Good*, solo).

- Landing: `/` — open the analyzer directly (`Open analyzer` → `/app`, no sign-in) or `Log in` (`/login`) to save projects.
- Product: `/app` — the full workspace.
- Projects: `/app/dashboard` — everything you saved, with its versions.

## What it does

1. Paste a project request (the website matrix is live in Round 2).
2. Every point is sorted into **Confirmed / Unclear / Missing**, with a
   **verbatim quote** for every Confirmed and Unclear point.
3. Select a point to highlight the exact source span in the request.
4. See a **blocker-weighted completeness score** with a per-category breakdown.
5. Review every vague term and **the decision it leaves open** in one panel.
6. Read a **deliverables checklist** and **5–8 ranked client questions**.
7. **Edit** the brief, checklist and questions in place.
8. **Merge a client follow-up**: paste their answers, re-run the same pipeline,
   and see a change log of which slots flipped and what is still open.
9. **Copy** each output separately or **download** everything as one Markdown file.
10. **Sign in** with a magic link (or Google/GitHub) and **save the analysis into
    a project** — the edited brief, not the raw response.
11. **Compare versions**: every save is numbered, and any two of them can be diffed.
12. **Restore** an earlier version. Restoring adds a new head; the history stays intact.

Sign in to keep projects, versions and restores. The audit trail covers every
analysis, signed in or not.

## How it works

The model proposes; deterministic code decides.

```
POST /analyse ──► LangGraph: Extract ──► Verify ──► Slot-check ──► Rank ──► brief
                                  │           │            │           │
                                Groq       quote-or-    52-term     blocker-
                            gpt-oss-120b   reject +     lexicon     weighted
                            (JSON, temp 0) spans        flags       score
```

- `api/verify.py` — quote-or-reject: case/whitespace-insensitive matching that
  returns the exact original substring plus its character span.
- `api/lexicon.py` — word-boundary vague-language detection; hits become Unclear
  points and name the open decision.
- `api/slots.py` — the 12-slot website matrix, validated at startup.
- `api/score.py` — blocker-weighted completeness (blockers ×3, other
  scope/deadline ×2, content/style/budget ×1).
- `api/brief.py` — brief, checklist and questions assembled by code from the
  slot verdicts, never by the model.
- `api/audit.py` — append-only audit log in the application database, chained
  with HMAC-SHA256; no readable request text is stored.
- `api/db.py` — one `DATABASE_URL` for everything (SQLite locally, Postgres in
  production); Alembic is the only schema authority.
- `api/agent.py` — the four-node LangGraph pipeline.
- `api/extract.py` — Groq extraction (JSON mode, temperature 0), one retry on
  invalid output, a 25s request budget, and a deterministic fallback.
- `frontend/src/lib/api.ts` — runtime response guard (Pydantic owns inbound,
  this rejects a malformed response before the UI can render it).

If `GROQ_API_KEY` is absent, the model times out, or the model output is
unusable, the API still returns the slot checklist, lexicon flags and verified
deterministic points — the page never shows a blank result.

## Measured results

Five spec cases, real API, first run of the day (single request at a time):

| # | Request | Score | Blockers | Confirmed slots | Time |
|---|---|---|---|---|---|
| 1 | `Build a modern website quickly.` | 13.0% | 1/4 | Deliverables | 5.1s |
| 2 | 5-page dental site, launch 15 March | 39.1% | 3/4 | Deliverables, Pages, Deadline | 4.0s |
| 3 | `make an app for my shop, simple, launch soon` | 13.0% | 1/4 | Deliverables (app note) | 3.2s |
| 4 | Hinglish bakery site, `jaldi` | 26.1% | 2/4 | Deliverables, Pages | 3.4s |
| 5 | Hinglish, `next month`, budget later | 13.0% | 1/4 | Deliverables (deadline Unclear) | 0.7s* |

\*Case 5 hit the deterministic fallback in that run; the rules now surface
`next month` as Unclear instead of Missing. With a live model the result can
add more points. The first case is contract-tested and always lands on
13.0%, 1/4 blockers, with `modern` and `quickly` Unclear.

## Stack

- Next.js 14.2 (App Router), TypeScript strict, Tailwind 3.4.
- FastAPI + Pydantic v2.
- LangGraph `StateGraph` with Extract → Verify → Slot-check → Rank.
- Groq `openai/gpt-oss-120b` via the OpenAI-compatible API, JSON mode,
  temperature 0, `GROQ_MODEL` overridable.
- One SQLAlchemy 2.0 database for users, sessions, projects, analyses and the
  audit chain: SQLite in WAL mode locally, Postgres in production. Alembic
  migrations are the only schema authority.

## Run it locally

Backend (Python 3.12+):

```bash
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt   # Windows
# source .venv/bin/activate && pip install -r requirements.txt   # macOS/Linux

# optional: put GROQ_API_KEY in .env, or export it
uvicorn api.main:app --reload --port 8000
```

Frontend (Node 20+):

```bash
cd frontend
npm install
cp .env.example .env.development.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

`.env.development.local` is read by `next dev` only, so a production build never
bakes a local address into the browser bundle.

Open `http://localhost:3000` and press **Start a project**.

## Test

```bash
.venv/Scripts/python -m pytest -q
cd frontend && npm run lint && npx tsc --noEmit && npx vitest run && npm run build
```

151 pytest tests (143 on SQLite plus 8 Postgres-only) cover quote verification,
lexicon word-boundaries, slot data, scoring, brief assembly, the API contract
(including the first spec case), the deterministic date/budget/page rules,
relative deadlines, follow-up text, the model retry/downgrade/drop paths,
audit-chain integrity and tamper detection, magic links, OAuth state, refresh
rotation, project CRUD, ownership isolation, version history and restore.

The frontend suite has 37 Vitest tests, including axe-core accessibility checks
for the landing page, the login panel, the workspace and the project views.

### The same suite against Postgres

The tests are dialect-agnostic. Point them at a Postgres instance and every
test gets its own throwaway schema:

```bash
docker run -d --name scopelens-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=scopelens -p 55432:5432 postgres:16

# Windows PowerShell
$env:SCOPELENS_TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:55432/scopelens"
.venv/Scripts/python -m pytest -q
```

Without that variable the suite runs on SQLite, one throwaway file per test.

The first spec case must always come out as:

```
"Build a modern website quickly." -> 1 of 12 confirmed (deliverables),
"modern" and "quickly" Unclear, everything else Missing, score 13.0%.
```

## Deploy

The product is two services: a FastAPI API with a Postgres database, and the
Next.js frontend. Both run on [Antideploy](https://antideploy.com); `render.yaml`
covers the same API on Render if you prefer it.

### Antideploy (the current target)

| Service | What it is | How it is configured |
|---|---|---|
| `scopelens-api` | FastAPI + Postgres | `main.py` at the repo root is the ASGI entry point; `Procfile` spells out the start command |
| `scopelens` | Next.js frontend | `frontend/server.js` forwards `/analyse`, `/health`, `/auth/*` and `/projects*` to `API_ORIGIN` **at runtime** |

- **One origin, no CORS.** The browser calls the frontend's own origin; the
  Next.js server proxies those paths to the API. Nothing about the API's
  address is baked into the bundle at build time, so the same image can be
  pointed at another API.
- **Migrations run on boot.** `api/db.py` upgrades the database to
  `alembic head` during startup. In production a failed migration is fatal:
  the container refuses to start rather than serving traffic against a schema
  nobody reviewed.
- **Health check:** `GET /health` → `{"status": "ok", "service": "ScopeLens API"}`.

Environment for the API service:

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | the platform database (or `postgres://…`, normalised to `postgresql+psycopg://`) |
| `GROQ_API_KEY` | your Groq key — without it the deterministic fallback still answers |
| `SCOPELENS_JWT_SECRET` | 32+ bytes; the access-token signing key |
| `SCOPELENS_HMAC_SECRET` | 32+ bytes; the audit-chain key. Changing it invalidates verification of older entries |
| `SCOPELENS_ENV` | `production` |
| `SCOPELENS_API_URL` | the API's public URL — the OAuth `redirect_uri` is built from it |
| `SCOPELENS_FRONTEND_URL` | where the browser is sent after sign-in |
| `SCOPELENS_CORS_ORIGINS` | comma-separated frontend origins (only needed for direct API calls) |
| `RESEND_API_KEY` | magic-link delivery. A relay can also set `RESEND_API_URL` and `EMAIL_FROM` |

Environment for the frontend service:

| Variable | Where it comes from |
|---|---|
| `API_ORIGIN` | the API's public URL — read when the server starts, not at build time |
| `SCOPELENS_CHROMIUM_SERVERLESS` | `1` to render PDF exports with the Chromium bundled in `@sparticuz/chromium`; without it the export falls back to Markdown |

Do **not** ship a `.env` file with the bundle: `frontend/.env.development.local`
is dev-only by design, and anything in the archive is baked into the build.

### Rollback

- **Schema.** Every migration has a downgrade: `alembic downgrade -1` (or
  `base`) on the API container. Take a backup first — downgrading drops the
  tables it created.
- **Application.** Redeploy the previous commit. The API and the frontend are
  independent services, so one can be rolled back without the other.
- **Audit chain.** `SCOPELENS_HMAC_SECRET` is what makes verification possible.
  Rolling it back invalidates the verification of every entry written with the
  old key. Rotate it deliberately, not as a reflex.

### Render (alternative)

`render.yaml` carries the same contract: a Postgres service, `DATABASE_URL`
wired from it, secrets generated on the platform, `alembic upgrade head` in the
start command (`preDeployCommand` is a paid-plan feature) and
`healthCheckPath: /health`.

### After any deploy

1. Warm the API once (`GET /health`) — a cold container can take a moment.
2. Test the whole flow in an incognito window: sign in → analyse → save to a
   project → rename → duplicate → restore a version → export.
3. The landing page fires a health request of its own, which warms a cold
   instance while the visitor reads.

## Data provenance

- The authentic Round 1 artifacts (`scopelens-website-slots-v1.json`,
  `scopelens-lexicon-v1.json`) were not available at build time, so the slot
  matrix and lexicon in `api/slots.json` / `api/lexicon.json` are a
  reconstruction matching the Round 1 structure (12 slots, blockers
  deliverables/pages/features/deadline; 52 vague-language terms). The schema
  mirrors the originals, so the authentic files can be dropped in unchanged —
  the app validates both files at startup and the test suite covers the
  first-test verdicts either way.
- The first-test verdicts are encoded in the deterministic layer and covered by
  tests; they are not model-dependent.

## Disclosure

- The extractor uses **Groq `openai/gpt-oss-120b`** (JSON mode, temperature 0).
  The plan named **Llama 3.3 70B Versatile**, which Groq retired before
  submission; the model id is configurable with `GROQ_MODEL`.
- The brief, checklist, questions, score and change log are assembled by
  **deterministic code**, never written by the model.
- Code was written with **AI assistance**; the builder can explain every part.
- The audit log stores hashes and metadata, **not readable request text**.
