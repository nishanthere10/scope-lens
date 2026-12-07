# ScopeLens — CodeAstra India 2026 | Agentic AI Track | Round 1: The Plan

**Team:** Breaking Good — Nishant Shetty (solo)
**Round 1 deadline:** 4 Dec 2026, 6:00 PM IST. Organiser form only.

Paste a vague client request. Get back a verified brief, a completeness score, and the exact questions that unblock the build.

Freelance requests arrive as two lines on WhatsApp or a short email. The page count, feature list, content owner, deadline and sign-off are usually absent, and the builder either guesses or loses days to follow-ups. ScopeLens turns that raw message into a build-ready brief in one pass: every point is linked to the exact words it came from, every gap is named against a fixed checklist, and the draft is built only from what the client actually confirmed. Undecided slots stay marked *To be confirmed* — never filled in by guesswork.

---

## 1. Problem

Clients describe the outcome they want, not the decisions a builder needs. Across website, app and design requests, the same five decisions are missing most often:

- **Scope:** how many pages, screens or deliverables.
- **Function:** what the product must do — booking, payment, enquiry form, login.
- **Content:** who supplies text, photos, logo and data.
- **Deadline:** a date, not "quickly" or "ASAP".
- **Done:** what acceptance looks like, and who signs it off.

> "Build a modern website quickly" — no page count, no features, no content owner, no date.

The cost lands later: a quote priced on a guess, a first version built on the wrong scope, and a revision cycle that could have been one question list on day one. ScopeLens covers the intake step only. It does not build the product, manage the project, or contact the client.

## 2. Who it is for

| User | What goes wrong today | What ScopeLens gives them |
|---|---|---|
| Freelancer working alone | Quotes price and date off an incomplete request, then absorbs the rework. | The gaps listed before quoting, and a ranked question list ready the same day. |
| Small team (2–10) | One person takes the brief, another builds it. Decisions stay buried in a chat thread. | One written brief with open points marked, used by everyone on the job. |
| Client (owner, founder) | Does not know what a builder needs, so content and sign-off surface late. | A short set of plain questions, asked once, at the start. |

Context: enquiries from marketplaces, referrals, Instagram, WhatsApp and email. No project manager and no intake template on either side, so the product has no setup: paste the request and review the output.

## 3. Solution

The user pastes a request. The original text stays pinned on the left of the screen. On the right, every extracted point is grouped into three:

- **Confirmed** — Stated clearly in the request. Each point carries its source quote.
- **Unclear** — Mentioned, but too vague to build from — "modern", "simple", "ASAP". Shown with the quote and the decision it leaves open.
- **Missing** — A required decision the request never makes. Listed against the fixed slot matrix (Section 6).

Two outputs follow, both editable in place: a draft brief with a deliverables checklist, assembled from Confirmed points only, and a list of client questions ranked by what blocks work first — scope, then deadline, then content, then style. The user copies the brief, the checklist and the questions separately and sends them through their own chat or email. ScopeLens sends nothing itself. A blocker-weighted completeness score sits above the review: confirmed slots out of required slots (for example 4 of 12), with scope and deadline weighted above style. It tells the user at a glance whether work can start, and moves as client answers come back.

### Worked example

Input: "Build a modern website quickly." Output below is the planned result for that input.

| Label | Point | Source |
|---|---|---|
| Confirmed | A website is to be built | "Build a ... website" |
| Unclear | Style named, not defined | "modern" — no reference given |
| Unclear | Deadline implied, no date | "quickly" — no date given |
| Missing | Pages, features, content owner | Not in the request |
| Missing | Acceptance criteria, approver | Not in the request |

**Questions generated, in order:**

1. How many pages, and which ones?
2. What should visitors be able to do on the site?
3. By what date does it need to be live?
4. Who provides text, photos and logo?
5. Can you share a site you mean by "modern"?

**Completeness for this input: 1 of 12 slots confirmed.** The draft brief for it contains one deliverable line and eleven slots marked *To be confirmed*.

**Why this is not a chatbot summary.**

1. **Quote-or-reject:** deterministic Python checks every point against the source text — no matching quote, no point shown.
2. **Confirmed-only brief:** code assembles the brief; the model never writes it directly, so a guess cannot become a deliverable.
3. **Fixed coverage:** a 12-slot matrix for websites (11 for apps, 10 for design) is checked every run, not whatever the model happens to notice.
4. **Closes the loop:** blocker-weighted score plus follow-up merge — paste the client's answers and slots flip to Confirmed with a visible change log.

## 4. User flow and architecture

| 1 — PASTE | 2 — REVIEW | 3 — VERIFY | 4 — EDIT | 5 — COPY |
|---|---|---|---|---|
| Paste one request from chat or email. No account. | Points sorted into Confirmed, Unclear, Missing, with quotes. | Code checks every quote and every required slot. | User edits brief, checklist and questions beside the original. | Copy each output and send it through the user's own channel. |

### Architecture — agent pipeline with a code verification layer

**Client — Next.js 14 (App Router), TypeScript 5 strict, Tailwind CSS**
Paste view, side-by-side review with click-to-highlight quotes, completeness meter, inline editor. No login, no saved history in v1.

↓ JSON over HTTPS, schema-validated both ways ↓

**Agent — LangGraph StateGraph on FastAPI (Python 3.12)**
Four nodes: **Extract** (Groq / Llama 3.3 70B Versatile, JSON mode, temp 0, points + quotes + slot IDs) → **Verify** → **Slot-check** → **Rank**. A failed point retries once with the reason; a second failure drops it and logs why.

↓

**Verification + Storage — Deterministic Python, SQLite (WAL), HMAC-SHA256**
Normalised quote matching, versioned lexicon, slot coverage — no model. Each run goes to an append-only, HMAC-SHA256 hash-chained audit log.

## 5. Features

| Feature | Detail |
|---|---|
| Evidence-linked sorting | Every deliverable, feature, date and constraint labelled Confirmed / Unclear / Missing with its verbatim quote. Click a point, the source highlights. |
| Coverage matrices — 12 / 11 / 10 slots | Website: 12 slots. App: 11. Design: 10. Each slot has a definition and a pass rule, so coverage is the same every run. |
| Blocker-weighted completeness | Scope and deadline weigh more than style. The meter shows whether work can start, not just how much text arrived. |
| Vague-language detector | Versioned lexicon of 40+ terms — "modern", "simple", "ASAP" — each flag names the decision it leaves open. |
| Ranked clarification queue | 5–8 questions in order — scope, deadline, content, style — each tied to the slot it closes. Copy-ready as one message. |
| Follow-up merge with change log | Paste the client's reply. Slots re-verify, flip to Confirmed, brief rebuilds, diff shows what changed and what is still open. |
| Export pack | Brief, checklist and questions copy separately for WhatsApp / email, or download as one Markdown file. |

## 6. Tech stack

Next.js 14 · TypeScript · Tailwind CSS · Python 3.12 · FastAPI · LangGraph · SQLite

| Layer | Choice | Role in this product |
|---|---|---|
| Frontend | Next.js 14.2, TypeScript 5 strict, Tailwind CSS 3.4 | Paste, review and editor in one codebase. Shared types mirror the Pydantic schema. |
| API | Python 3.12, FastAPI, Pydantic v2 | One async endpoint: POST /analyse. Pydantic v2 is the contract and rejects non-matching model output before verification. |
| Agent orchestration | LangGraph (StateGraph), Groq Python SDK | Typed state across Extract, Verify, Slot-check and Rank, with one retry edge and a node trace stored per run. |
| Model | Groq API — Llama 3.3 70B, JSON mode, temp 0 | Extraction and question wording only, as structured JSON. The deterministic layer decides what reaches the brief. |
| Verification | Deterministic Python 3.12 — no model | Normalised quote matching, versioned JSON lexicon (40+ terms), slot coverage. Same input, same verdicts — testable without an API call. |
| Storage | SQLite 3 (WAL), HMAC-SHA256 | Append-only, hash-chained audit log per run: input hash, points, verdicts, final brief. No readable text retained beyond the session. |
| Hosting | Vercel (frontend), Render (API) | Free tiers, HTTPS by default, public live URL. |
| Testing | Pytest, Vitest, graded fixtures | Unit tests for quote matching, lexicon and slot coverage; regression on 3 graded + 2 mixed-language requests. |

### Verification design

1. **Quote-or-reject.** Every Confirmed or Unclear point must carry a verbatim source phrase. Code normalises case and whitespace and checks it against the pasted text. No match, no point.
2. **Confirmed-only assembly.** Brief and checklist are built by code from Confirmed points only. Unclear and Missing render as *To be confirmed*.
3. **Slot-matrix coverage.** Website matrix (12 slots): deliverables, pages, features, content owner, assets, deadline, budget, acceptance, approver, revisions, hosting, maintenance. Every slot ends as Confirmed, Unclear or Missing; blocker slots (scope, deadline) must be Confirmed before quoting.
4. **Fallback.** If the model call fails, the API returns the slot checklist and lexicon flags on their own.

## 7. Responsibilities

Solo entry. One person holds every role, and the scope in Section 8 is sized for that.

| Member | Responsibilities |
|---|---|
| Nishant Shetty — Team leader, sole builder | Product design (sorting rules, slot matrices, question ranking); frontend in Next.js and TypeScript; FastAPI service and LangGraph pipeline; prompt design and the verification layer; test set and regression runs; documentation, demo and submissions for Rounds 2 and 3. |

## 8. Plan across the three rounds

| Round | Dates | Deliverable |
|---|---|---|
| 1 — Plan | 3–4 Dec | This document, submitted through the organiser form as a Drive link. |
| 2 — Build | 5–8 Dec | Core loop: paste, LangGraph extraction, quote verification, slot checklist, completeness score, editable brief, ranked questions, copy and Markdown export. Live URL, public repository, architecture note. Tested against the three sample requests. |
| 3 — Finish | 11–14 Dec | Follow-up merge, second and third slot matrices (app, design), wider lexicon, long-request and follow-up-message edge cases, accessibility pass, final presentation. |

### Scope

**In scope.** One input, one review, one editable brief, one question list, follow-up merge, export. No accounts, no integrations.

**Out of scope.** Sending messages, CRM or email integrations, payments, project tracking, team workspaces. Each is a separate product.

**Cut order if time slips:** follow-up merge, extra slot matrices, export polish. The sorting, quote verification, slot coverage and edit-and-copy stay — they are the product.

**Main technical risk:** extraction errors on short, informal Hinglish or mixed-language requests. Mitigation: the sample set includes two mixed-language requests, and verification failures default to Missing rather than to a guessed point.

**Feasibility:** No new infrastructure to learn. The full stack — Next.js 14 / TypeScript, Python 3.12 / FastAPI / Pydantic v2, LangGraph, SQLite (WAL) with an HMAC-SHA256 hash-chained audit log, and the Groq API in JSON mode — is the builder's working stack, used end to end. The only new design work is content, not engineering: the slot matrices (12 / 11 / 10 slots) and the 40+ term vague-word lexicon. Round 2 therefore goes on the core loop — paste, verify, score, brief, questions — not on setup.

## 9. Expected impact

- **Fewer wrong starts.** Missing decisions surface before building begins, instead of after a first version is rejected — and every brief line traces to a client quote, so a dispute is settled by the source text, not by memory.
- **Faster clarification.** One ranked question list on day one replaces days of scattered follow-ups across a chat thread, and the follow-up merge re-scores the brief when answers arrive.
- **One definition of done.** Client and builder work from the same brief and checklist, with open points visible to both.
- **A reusable intake step.** The same flow applies to website, app, design and content enquiries — only the slot matrix changes.

Measurement plan for Round 2: review time per request with and without ScopeLens, and sorting accuracy against hand-labelled verdicts on the sample set. Results will be reported in the Round 2 submission.

## 10. Roadmap

Slot matrices for more request types: video, writing, marketing, interiors. Question sets in Hindi and Hinglish, matched to the language of the incoming request. Saved briefs with client-answer history, behind an account and explicit retention controls. Quote templates generated from a completed brief, using the confirmed scope and deadline.

## 11. Team and participant details

| Field | Detail — as entered on the form |
|---|---|
| Event | CodeAstra India 2026, National Hackathon (We Code Coders), Agentic AI track |
| Team name | Breaking Good |
| Project | ScopeLens |
| Team size | 1 (solo entry) |
| Member | Nishant Shetty — team leader and sole builder |
| Email | vu4f2425050@pvppcoe.ac.in |
| Submission | This PDF on Google Drive (Anyone with the link — Viewer), submitted only through the organiser Round 1 form. Not on Unstop. |

**Project status.** ScopeLens is a new project for this event. Build windows: Round 2, 5–8 Dec 2026 and Round 3, 11–14 Dec 2026. Frameworks and libraries listed in Section 6 are used under their respective licences. Model: Groq API, Llama 3.3 70B Versatile.

Certificate spelling: team name **Breaking Good**, participant **Nishant Shetty**. Please use exactly as written here.

---
*ScopeLens — Team Breaking Good — CodeAstra 2026, Round 1*
