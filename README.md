# ScopeLens

Paste a vague client request. Get back a quote-verified brief, a blocker-weighted
completeness score, the decisions still missing, and the exact questions that
unblock the build.

Built for **CodeAstra India 2026, Round 2** (team *Breaking Good*, solo).

- Landing: `/` — one button opens the analyzer.
- Product: `/app` — the full workspace.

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

No login and no saved history.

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
- `api/audit.py` — append-only SQLite (WAL) audit log with an HMAC-SHA256 hash
  chain; no readable request text is stored.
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
- SQLite in WAL mode for the audit chain; no other storage.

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
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Open `http://localhost:3000` and press **Open the analyzer**.

## Test

```bash
.venv/Scripts/python -m pytest -q
cd frontend && npm run build
```

36 pytest tests cover quote verification, lexicon word-boundaries, slot data,
scoring, brief assembly, the API contract (including the first spec case), the
deterministic date/budget/page rules, relative deadlines, follow-up text,
the model retry/downgrade/drop paths, and audit-chain integrity/tamper detection.

The first spec case must always come out as:

```
"Build a modern website quickly." -> 1 of 12 confirmed (deliverables),
"modern" and "quickly" Unclear, everything else Missing, score 13.0%.
```

## Deploy

- API: Render (`render.yaml`). Set `GROQ_API_KEY`, `SCOPELENS_HMAC_SECRET`,
  `SCOPELENS_CORS_ORIGINS` (the Vercel origin) and optionally `GROQ_MODEL`.
  Health check: `GET /health`.
- Frontend: Vercel. Set `NEXT_PUBLIC_API_URL` to the Render URL **at build time**.
- Warm the API once after deploy, then test the whole flow in an incognito
  window. The landing page also fires a health request to warm a cold instance.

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
