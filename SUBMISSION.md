# ScopeLens — Round 2 submission pack

**Team:** Breaking Good (solo — Nishant Shetty)
**Event:** CodeAstra India 2026, Round 2
**Deadline:** Tue 8 Dec 2026, 10:00 AM IST
**Product name:** ScopeLens

## Links

| Item | Value |
|---|---|
| Live app | `[fill: Vercel URL]` |
| Live API | `[fill: Render URL]` |
| Public repo | `[fill: GitHub URL]` |
| Demo video (optional) | `[fill]` |

## One-line pitch

ScopeLens turns a vague client request into a quote-verified brief: it separates
what is confirmed from what is unclear or missing, scores completeness by
blockers, and writes the exact questions that unblock the build — then lets you
merge the client's answers and see what changed.

## Problem statement → product

| Organiser asked for | ScopeLens |
|---|---|
| Paste a vague project request | `/app` request pane with examples and a 10k-char limit |
| Confirmed requirements separated from unclear wording | Confirmed / Unclear / Missing columns, every point tied to a slot |
| Original request quoted | quote-or-reject verification returns the exact substring + character span |
| Decisions still missing | 12-slot matrix, blocker-weighted score, per-category breakdown |
| Deliverables checklist | code-assembled from confirmed slots + open blockers |
| Questions that must be put to the client | 5–8 ranked questions, each tied to the slot it closes |
| User can edit the result | brief, checklist and questions edit in place, with undo/redo |
| User can copy it | copy each output or download the whole brief as Markdown |

## The seven Round 1 features

1. **Evidence-linked sorting** — every Confirmed/Unclear point carries a verbatim
   quote; clicking it highlights the span in the request.
2. **12-slot website matrix** — deliverables, pages, features, content owner,
   assets, deadline, budget, acceptance, approver, revisions, hosting,
   maintenance. App/design requests use the website matrix with an honest
   Round 3 note.
3. **Blocker-weighted completeness** — blockers ×3, other scope/deadline ×2,
   content/style/budget ×1; the first test is 13.0% (3/23).
4. **52-term vague-language detector** — word-boundary matching; every hit names
   the decision it leaves open and is visible in the left-column panel.
5. **Ranked clarification queue** — 5–8 questions, ordered scope → deadline →
   content → style, each tied to a slot and labelled with its human name.
6. **Follow-up merge with a change log** — paste client answers, re-run the same
   `/analyse` endpoint, and see `Before → After` per slot plus what is still
   open. No new endpoint, no stored history.
7. **Separate export pack** — Copy brief / Copy checklist / Copy questions /
   Download Markdown.

## Architecture

```
Next.js 14.2 (TS strict)  ──POST /analyse──►  FastAPI + Pydantic v2
        │                                         │
        │                                  LangGraph StateGraph
        │                                  Extract → Verify → Slot-check → Rank
        │                                         │
        └── runtime response guard                ├─ Groq gpt-oss-120b (JSON, temp 0)
                                                  ├─ quote-or-reject spans
                                                  ├─ 52-term lexicon
                                                  ├─ blocker-weighted score
                                                  ├─ code-assembled brief/checklist/questions
                                                  └─ SQLite WAL + HMAC-SHA256 audit chain
```

**The model proposes; deterministic code decides.** The model can add points, but
a quote that is not found in the request is dropped. The score, brief, checklist,
questions and follow-up diff are computed by code. With no API key, the rules
still return a complete, non-blank result.

**Privacy:** the audit log stores metadata and hashes, never readable request
text. No login, no saved history.

## Evidence

- `pytest -q` → **44 passed**.
- `npm run build` → compiled successfully, TypeScript strict, 5 static routes.
- First test through the UI → **13.0%**, **1/4 blockers**, **1/12 slots**,
  `Deliverables` Confirmed, `modern` + `quickly` Unclear.
- Follow-up through the UI (first test + `Pages: Home, Menu and Contact. Launch by
  March 15. Budget $10k. Features: online ordering and checkout.`) →
  **56.5%**, 4 slots flipped to Confirmed, 0 blockers still open, diff rendered.
- Desktop 1440: shell equals viewport, request pane stays pinned while results
  scroll, checklist has 0 clipped items.
- Mobile 390: no horizontal overflow; document scroll.
- **Sorting accuracy (hand-checked):** on the spec first test, slot verdicts
  match the expected hand labels on all 12 slots (asserted in
  `tests/test_api.py`); on the follow-up case, exactly the 4 answered slots
  flip. **Analysis time (measured, local warm server):** 5 runs of the first
  test took 0.6–5.3s round-trip (median 3.9s); the UI shows elapsed seconds
  while waiting. Human review time was not separately instrumented.

## AI and data disclosure

- **Model:** Groq `openai/gpt-oss-120b` via the OpenAI-compatible API, JSON mode,
  temperature 0. The plan named Llama 3.3 70B Versatile; Groq retired that model
  before submission. `GROQ_MODEL` overrides the id.
- **Brief authorship:** deterministic code, never the model.
- **Code:** written with AI assistance; the builder can explain every part.
- **Data:** the authentic Round 1 `scopelens-website-slots-v1.json` and
  `scopelens-lexicon-v1.json` were unavailable at build time. `api/slots.json`
  (12 slots) and `api/lexicon.json` (52 terms) are a reconstruction matching
  the Round 1 structure and definitions; the schema mirrors the originals so
  the authentic files can replace them unchanged (startup validates both).
- **Audit:** append-only SQLite in WAL mode, HMAC-SHA256 chain, no readable
  request text.

## What is still open

- [ ] Deploy API to Render and frontend to Vercel; fill the links above.
- [ ] Set `GROQ_API_KEY`, `SCOPELENS_HMAC_SECRET`, `SCOPELENS_CORS_ORIGINS`
      (API) and `NEXT_PUBLIC_API_URL` (frontend, at build time).
- [ ] Warm the API and run the first test in incognito.
- [ ] Replace placeholder Round 1 lexicon/slots if the originals are available.
- [ ] Write the 6-page PDF (problem, product, architecture, features, evidence,
      Round 3 improvements, disclosure).
- [ ] Round 3: app/design matrices, saved briefs/share links, Vitest component
      tests, rate limiting on the public LLM endpoint.

## 60-second demo script

1. Open `/` → one CTA: **Open the analyzer**.
2. Press **Run the first test** → 13.0%, 1/4 blockers, `Deliverables` confirmed.
3. Click `Deliverables` → the word `website` is highlighted in the request.
4. Point at `modern` / `quickly` → the Vague language panel names the decision
   each one leaves open.
5. Open **Checklist** and **Questions** → edit one line; press undo/redo.
6. Paste a client reply into **Client replied?** → **Merge answers** → show the
   change log (4 slots flipped, 0 blockers still open) and the new 56.5% score.
7. Download Markdown; show the audit id in the toolbar.
