# ScopeLens — CodeAstra Round 2 agent spec

Prepared Sun 6 Dec 2026, 23:45 IST. This is the single spec for the coding
agent building ScopeLens for CodeAstra Round 2. Read this file first, then
the two JSON files and the Round 1 PDF listed in §9. Do not invent slot
names, lexicon terms, test verdicts, or judging rules — use the ones here.

## 1. The event and the deadline

- Event: CodeAstra India 2026, organiser We Code Coders
  (support@wecodecoders.in). Event page:
  https://wecodecoders.in/events/codeastra-india
- Team: **Breaking Good**, solo — Nishant Shetty (team leader and sole
  builder). College email vu4f2425050@pvppcoe.ac.in.
- Round 1: plan PDF submitted 4 Dec 2026, 03:48 IST. Selected for Round 2
  (email 4 Dec 23:43 IST): 300 of 1,000+ teams advanced.
- **Round 2 closes Tue 8 Dec 2026, 10:00 AM IST. Hard close — late
  submissions are not evaluated.** Aim to submit Mon 7 Dec night or Tue
  8 Dec 09:00 AM at the latest.
- Round 3 (if selected): 11–14 Dec, ₹399/team fee, 50 seats.
- Prizes: ₹30,000 total pool, $1,000 Adaption AI credits, $1,000 Inkloom AI
  credits, PPO + incubation from Inkloom AI. A valid Round 2 submission
  earns a Round 2 Completion Certificate.

## 2. The problem statement (organiser's words, verified)

"Build a system that turns vague project requests into clear briefs,
highlighting confirmed requirements, missing details, and client
questions."

The Round 2 email restates it as: a vague project request is pasted in,
and a draft brief comes out — the confirmed requirements separated from
the unclear wording and the decisions still missing, the original request
quoted, a deliverables checklist, and the questions that must be put to
the client. **The user must be able to edit the result and copy it.**

Product name: **ScopeLens** (renamed from BriefReady in Round 1).

## 3. The product, in one line

Paste a vague client request. Get back a verified brief, a completeness
score, and the exact questions that unblock the build.

## 4. What the judge must be able to do (this is what is scored)

A judge opens the live link and, with **no help, no walkthrough, no
sign-in**, does this end to end:
1. Pastes a vague request (e.g. "Build a modern website quickly.").
2. Gets points grouped **Confirmed / Unclear / Missing**, each with its
   **verbatim quote** from the original request.
3. Clicks a point and sees the source quote highlighted in the original
   request (evidence-linked review).
4. Sees a **completeness score** (blocker-weighted, §6).
5. Gets a **deliverables checklist** and **5–8 ranked client questions**.
6. **Edits** the brief, checklist, and questions in place.
7. **Copies** each output separately, or downloads the whole brief as one
   Markdown file (export pack).

"A login screen, settings page or empty dashboard alone will not count
as a working product." There is **no login** in v1 and **no saved history**.

## 5. The 7 features (from the Round 1 PDF — build exactly these)

1. **Evidence-linked sorting with click-to-highlight quotes.** Every
   Confirmed or Unclear point carries a verbatim phrase from the pasted
   text. Click a point → the source phrase highlights in the original
   request. A point with no matching phrase does not exist (§6,
   quote-or-reject).
2. **Coverage matrices sized 12 / 11 / 10 slots.** Website matrix is
   12 slots (§6). App (11) and design (10) matrices are Round 3 — do NOT
   build them now. Each slot has a definition and a pass rule, and ends
   Confirmed / Unclear / Missing.
3. **Blocker-weighted completeness.** Scope slots (deliverables, pages,
   features) and deadline weigh more than style. Blockers must be
   Confirmed before quoting.
4. **Vague-language detector with a versioned 40+ term lexicon.** Use
   `scopelens-lexicon-v1.json` (52 terms, v1.0). Each flag names the open
   decision it leaves (e.g. "modern" → which look/style is meant).
5. **Ranked clarification queue tied to the slot each question closes.**
   5–8 questions, order: scope → deadline → content → style. Each
   question names the slot it closes.
6. **Follow-up merge with change log / diff.** Paste the client's answers,
   slots flip to Confirmed, brief rebuilds, diff shows what changed and
   what is still open. (Cut first if time slips — §8.)
7. **Separate export pack row.** Copy brief, checklist, and questions
   separately; download all as one Markdown file.

## 6. The deterministic layer (the differentiation — build this FIRST)

The model proposes; plain code decides. Never let the model write the
brief directly.

- **Quote-or-reject (`api/verify.py`).** Normalise case/whitespace. Every
  Confirmed or Unclear point must carry a verbatim phrase from the pasted
  text. No match → the point is dropped and the drop is logged. This is
  deterministic Python, no model call.
- **Lexicon (`api/lexicon.json`).** Copy in `scopelens-lexicon-v1.json`
  (52 terms, version 1.0). Do not add, remove, or rename terms.
- **Slots (`api/slots.py`).** Copy the slot list from
  `scopelens-website-slots-v1.json` — 12 website slots: deliverables,
  pages, features, content owner, assets, deadline, budget, acceptance,
  approver, revisions, hosting, maintenance. Blockers: deliverables,
  pages, features, deadline. Each slot has a definition, a
  `confirmed_when` pass rule, a blocker flag, a ranked client question,
  and a rank (scope → deadline → content → style).
- **Completeness (`api/score.py`).** Blocker-weighted: confirmed slots
  out of required slots, scope and deadline weighted above style.
- **Brief assembly (`api/brief.py`).** The brief and checklist are
  assembled **by code from Confirmed points only**. Unclear/Missing
  render as *To be confirmed*. The model never writes the brief.
- **Audit log (`api/audit.py`).** Append-only SQLite (WAL) log,
  HMAC-SHA256 hash-chained per run: input hash, points, verdicts, final
  brief. No readable request text retained beyond the session.
- **Orchestration (`api/agent.py`).** LangGraph StateGraph, 4 nodes:
  Extract → Verify → Slot-check → Rank. Extract calls Groq (below). A
  failed point retries once with the reason; a second failure drops it
  and logs why.
- **Fallback.** If the model call fails, the API still returns the slot
  checklist and lexicon flags on their own — the page never shows a blank
  error.

### First test (must pass before anything else)
Input: "Build a modern website quickly."
Expected: **1 of 12 confirmed** — deliverables Confirmed; "modern" and
"quickly" flagged Unclear; everything else Missing. If it does not come
out 1/12, the slot/lexicon wiring is wrong, not the content.

## 7. Stack (exact — do not substitute)

- **Frontend:** Next.js 14.2, TypeScript 5 strict, Tailwind CSS 3.4.
  One page. Left: original request pinned. Right: points grouped
  Confirmed / Unclear / Missing with verbatim quotes. Completeness meter
  on top. Editable brief + checklist + questions (edit in place). Copy
  buttons per output + Markdown download. Shared types mirror the
  Pydantic v2 schema; schema-validated both ways.
- **Backend:** Python 3.12, FastAPI, Pydantic v2. One endpoint:
  `POST /analyse` — `{request_text, request_type: "website"|"app"|"design"}`
  → `{points[], slots[], completeness, brief, checklist, questions[], audit}`.
  Only `"website"` is live in Round 2; `"app"` and `"design"` return the
  website behaviour with a note, or a clean "coming in Round 3" — never a
  crash.
- **Model:** Groq API — **Llama 3.3 70B Versatile, JSON mode, temperature
  0**, via the Groq Python SDK. Key in env var `GROQ_API_KEY`, **never in
  the repo**. If no key is provided, the deterministic layer (§6) still
  works and the page still returns the slot checklist + lexicon flags.
- **Storage:** SQLite 3 (WAL) append-only audit log + HMAC-SHA256 hash
  chain. No other database in v1.
- **Testing:** Pytest (backend first — quote matching, lexicon flags, slot
  coverage). Vitest for the frontend meter/copy only if time remains.
- **Hosting:** frontend on Vercel, API on Render, HTTPS, public live URL.
  **Render free tier sleeps — first load can take ~1 min. Warm it before
  submitting; do not let the judge's first click be a cold start.**
- **Repo:** fresh public repo `scopelens` (Round 2 build window — do not
  reuse any Round 1 artifact as the code repo). README states what it is,
  how to run it, and the disclosure in §10.

## 8. Test set (Mon morning — hand-labelled, run as regression)

1. "Build a modern website quickly." → expect 1/12 confirmed (§6).
2. A website request with pages + deadline stated but no budget and no
   content owner.
3. An app request: "make an app for my shop, simple, launch soon".
4. A mixed-language / Hinglish website request.
5. A mixed-language request with a date in words ("next month",
   "Diwali se pehle").
- Unit tests (pytest): quote matching, lexicon flags, slot coverage.
- Measure for the updated PDF: review time per request with vs without
  ScopeLens, and sorting accuracy vs the hand labels. Real measured
  numbers only — never invent them.

## 9. Files to read before coding

- This spec (you are reading it).
- `scopelens-lexicon-v1.json` — 52 vague terms, v1.0 → `api/lexicon.json`.
- `scopelens-website-slots-v1.json` — 12 website slots → `api/slots.py`.
- `codeastra-briefready-round1-pdf.pdf` — the submitted 6-page Round 1
  plan (stack, matrices, cut order, Round 3 scope). The PDF is the
  authority on slot names and feature wording; this spec is the authority
  on Round 2 build order and deadlines.
- `scopelens-round2-build-plan-2026-12-05.md` — the earlier build plan
  (same content as this spec, in plan form).

All of these live in
`~/workspace/goals/hackathon-project-build/files/`.

## 10. Rules the build must respect (organiser rules — do not break them)

- **Built during the official build window** (5–8 Dec). Pre-window work
  does not count; substantial pre-built work = disqualification. This
  repo is fresh for Round 2.
- **AI tools are permitted, but significant AI assistance must be
  disclosed.** State in the README and the updated PDF: the extractor
  uses Groq Llama 3.3 70B (JSON mode), the brief is assembled by
  deterministic code, and the code was written with AI assistance. The
  builder must be able to explain every part of the implementation.
- **Reused material must be disclosed.** The lexicon and slot matrices
  come from the Round 1 plan — say so in the README.
- **One team per participant; solo here.** Only the team leader submits,
  one submission per team.
- **Every link must open without sign-in.** Test in an incognito window
  before submitting. Teams lost Round 1 places over inaccessible links.

## 11. What to submit (Round 2 — via the link in the WhatsApp group only)

The submission link is posted in the official WhatsApp group only, not
emailed: https://chat.whatsapp.com/KrM6QMUJxAg4t54WXPUCnF — check it Mon
7 Dec evening. Submit:
1. Working project link (live, no sign-in).
2. Source-code repository link (public `scopelens` repo).
3. Updated project PDF (6 pages, same plain-words style as Round 1):
   what changed from the plan, completed features list, technology and
   implementation details, the test results (§8), and the 3 Round 3
   improvements (§12). Drive link, anyone-with-link.
4. List of completed features.
5. Technology and implementation details.
6. Explanation of changes from the original plan.
7. Three major improvements for Round 3 (meaningful, not cosmetic).

## 12. The 3 Round 3 improvements (draft — meaningful, from the Round 1 plan)

1. Follow-up merge with change log — paste the client's answers, slots
   flip to Confirmed, brief rebuilds, diff shows what changed and what
   is still open.
2. App (11-slot) and design (10-slot) matrices + wider lexicon.
3. Hindi/Hinglish question sets matched to the language of the request,
   plus long-request and follow-up-message edge cases and an
   accessibility pass.

## 13. Cut order if time slips (do not reorder)

Cut first: follow-up merge → extra slot matrices → export polish.
**Never cut:** sorting (Confirmed/Unclear/Missing), quote verification,
slot coverage, edit-and-copy. They are the product.

## 14. Schedule (from now — Sun 6 Dec 23:45 IST — to Tue 8 Dec 10:00 AM)

- **Tonight (Sun):** Step 0 — Groq key + fresh public `scopelens` repo.
  Step 1 — backend skeleton + deterministic layer (§6). First test 1/12.
- **Mon 7 Dec:** Step 2 — one-page frontend. Step 3 — the 5-test set.
  Step 4 — deploy (Vercel + Render) + updated PDF.
- **Tue 8 Dec 09:00 AM:** final incognito test of every link, then submit
  via the WhatsApp group link. Hard close 10:00 AM.

## 15. How to start (agent: do this first)

1. Read this spec, the two JSON files, and the Round 1 PDF.
2. Report back your understanding in 5 lines and the file list you will
   create, before writing code.
3. Build Step 1 (deterministic layer) first — it works with no Groq key.
4. Ask the user only for the Groq API key (`GROQ_API_KEY`). Do not ask
   for anything else that is already in this spec.
