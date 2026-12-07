# ScopeLens — brutal Round 2 audit (7 Dec 2026)

Scope: `doc-codeastra.md` vs. the running product at `/` and `/app`, backend `api/`,
frontend `frontend/`. Evidence captured from the live app at 1440×1000 and 390×844,
real Groq calls on, first-test run through the UI.

## Verdict

The **core judge flow is real and spec-shaped**: paste → Confirmed/Unclear/Missing
with verbatim quotes → click-to-highlight → blocker-weighted score → checklist +
5–8 questions → edit in place → copy each / download Markdown. First test still
lands on 13.0%, 1/12 confirmed, 1/4 blockers.

It is **not yet a winning submission**. The gaps that matter, in order:

1. **Not deployed** — no public Vercel + Render URL; the spec's judge flow starts
   at a live link. This is the only true P0 blocker left.
2. **Spec feature 6 (follow-up merge + diff) is missing.** It is the one of the
   seven Round 1 features not built, and it is also Round 3 improvement #1. Building
   it now is the single biggest product differentiator available.
3. **The model disclosure is stale and the README overstates the stack.**
   Groq retired `llama-3.3-70b-versatile`; the app runs `openai/gpt-oss-120b`
   (env-overridable). README, landing footer and submission copy still say
   “Llama 3.3 70B”.
4. **The `/app` desktop layout is not the pinned workspace the spec describes.**
   Measured: document height **2090px** at a 1000px viewport; the request pane
   scrolls away; the left column has **1334px of dead space** below the summary.
5. **Checklist text is clipped.** 2 of 4 items have `scrollWidth > clientWidth`
   (single-line `<input>` holding a full question).
6. **Questions leak implementation details.** They render `Slot: content_owner /
   Rank: 4` instead of the human slot name, and deadline questions sort after
   content questions (rank 6) contrary to the spec's scope → deadline → content order.
7. **Feature 4 (vague-language detector) is not surfaced as a first-class panel.**
   `lexicon_flags` exist in the API and one “Vague wording” card appears under
   Unclear, but the decision each flag leaves open is not reviewable in one place.
8. **No runtime schema validation on the frontend.** Pydantic validates inbound;
   the browser trusts `response.json()` as `AnalyzeResponse` (types only).
9. **Loading has no time signal.** Real calls measured 4.0–19.4s. The skeleton is
   static; a 19s wait reads as broken.
10. **Placeholder provenance risk.** `api/lexicon.json` has 52 terms v1.0 and
    `api/slots.json` 12 slots v1.0, but they were reconstructed, not copied from
    the Round 1 artifacts named in the spec. Disclose or replace before submitting.

## Spec compliance matrix

| Spec requirement | State | Evidence / note |
|---|---|---|
| §4.1 paste a vague request | PASS | `/app`, textarea + examples |
| §4.2 Confirmed/Unclear/Missing + verbatim quote | PASS | 3 columns, quote-or-reject spans |
| §4.3 click point → highlight source | PASS | `PointsPanel` → `RequestPane` evidence view |
| §4.4 completeness score | PASS | blocker-weighted, 13.0% first test |
| §4.5 checklist + 5–8 ranked questions | PASS* | 8 questions; checklist clipped; order bug |
| §4.6 edit brief/checklist/questions | PASS | all three tabs editable |
| §4.7 copy each + Markdown download | PASS | Export pack, 4 buttons |
| No login / no saved history | PASS | none |
| §5.1 evidence-linked sorting | PASS | |
| §5.2 12-slot matrix, app/design deferred | PASS | `note` for app/design |
| §5.3 blocker-weighted completeness | PASS | weights documented in `score.py` |
| §5.4 52-term lexicon, each flag names decision | PARTIAL | data present, UI only shows one card |
| §5.5 ranked queue tied to slot, order scope→deadline→content→style | PARTIAL | tied, but deadline rank 6 and raw ids shown |
| §5.6 follow-up merge with change log / diff | **MISSING** | not built (cut per §13) |
| §5.7 separate export pack row | PASS | |
| §6 quote-or-reject | PASS | 33 tests |
| §6 lexicon / slots data | PARTIAL | structure valid, provenance placeholder |
| §6 brief assembled by code from Confirmed only | PASS | `brief.py` |
| §6 audit SQLite WAL + HMAC chain | PASS | tests cover tamper detection |
| §6 LangGraph 4 nodes | PASS | Extract → Verify → Slot-check → Rank |
| §6 retry once / drop / fallback | PASS | plus model-error fallback |
| §6 first test 1/12 | PASS | 13.0%, Deliverables only |
| §7 Next 14.2 / TS strict / Tailwind 3.4 | PASS | `tsconfig strict: true` |
| §7 shared types + schema-validated both ways | PARTIAL | Pydantic in; no browser validation |
| §7 one endpoint `/analyse` | PASS | |
| §7 app/design never crash | PASS | note returned |
| §7 Groq Llama 3.3 70B, JSON, temp 0 | SUBSTITUTED | model retired; `gpt-oss-120b`, env override |
| §7 SQLite only | PASS | |
| §7 pytest | PASS | 33 passed |
| §7 Vitest | NOT BUILT | optional per spec |
| §7 Vercel + Render public HTTPS | **MISSING** | local only |
| §7 fresh public repo + README disclosure | PARTIAL | repo exists; README model line stale |
| §8 five-case regression + measured numbers | PARTIAL | run now, not recorded in submission docs |
| §10 disclosure in README + PDF | PARTIAL | README has disclosure, model name wrong |
| §11 submission PDF + feature/tech lists | MISSING | not written |

## UI/UX findings (measured, not opinions)

| # | Severity | Finding | Evidence | Fix |
|---|---|---|---|---|
| 1 | P1 | Desktop is a long document, not a pinned workspace | shell 2090px @ 1000px viewport; request pane scrolls away | fixed-height shell ≥1025px, independent scroll columns |
| 2 | P1 | 1334px empty left column below summary | rect math at 1440 | fixed shell + lexicon panel fills the space usefully |
| 3 | P1 | Checklist text clipped | 2/4 inputs `scrollWidth 567/668 > clientWidth 543` | auto-growing wrapping textarea |
| 4 | P2 | Questions show `Slot: pages / Rank: 2` | `BriefEditor` `.ed-meta` | human slot name + “Closes …”, no internal rank |
| 5 | P2 | Deadline question sorts after content | ranks: pages 2, features 3, content 4–5, deadline 6 | rank deadline 4, shift content down |
| 6 | P2 | Vague-language decisions not reviewable together | only one “Vague wording” card | left-column Lexicon panel: term → open decision, clickable |
| 7 | P2 | Loading gives no time feedback; 19.4s worst case | measured 4.0–19.4s across 5 cases | elapsed seconds + slow hint + model timeout |
| 8 | P2 | Missing cards are dead ends | “No matching quote found”, not clickable | “Not mentioned” + click opens the question that closes the slot |
| 9 | P2 | Landing footer + README name a retired model | `page.tsx:151`, `README.md` | correct disclosure, mention env override |
| 10 | P3 | Low-contrast muted text | `.point-quote.none #a3a3ab`, `.props-empty #a3a3ab` | darken to ~#6b6b75 |
| 11 | P3 | Mobile shows two “Completeness” headings | summary + meter stacked ≤1024 | rename summary heading “Request status” |
| 12 | P3 | No per-route title | both routes share landing title | `app/app/layout.tsx` metadata |
| 13 | P3 | Landing scroll-reveal can look blank in screenshots | `.uc-card opacity:0` until IO | keep IO, add no-JS/reduced-motion fallback |
| 14 | P3 | `RequestPane` tab buttons omit `type="button"` | lines 80–96 | add type |

## Feature brainstorm — ranked by judge impact / effort / risk

1. **Follow-up merge + change diff** (spec §5.6). Paste client answers, append to the
   working text, re-run the same `/analyse` endpoint, diff previous vs new slot
   verdicts, show “what changed” and “what is still open”. No new endpoint, no new
   storage. Impact: very high. Effort: medium. Risk: medium (must keep first test).
2. **Vague-language panel** (spec §5.4). Term → open decision, click to highlight,
   count in the header. Impact: high (differentiator visible). Effort: low.
3. **Actionable Missing slots.** Click a Missing card → jumps to the exact question
   that closes it. Impact: high (turns a dead column into a workflow). Effort: low.
4. **Honest progress state.** Seconds elapsed, cold-start note after 8s, 30s model
   timeout. Impact: high (perceived reliability). Effort: low.
5. **Response contract guard.** Reject malformed payloads with a clean error instead
   of rendering `undefined`. Impact: medium. Effort: low.
6. **Score “why” explainer.** Hover/focus the formula line to see the weights and
   the next cheapest win. Impact: medium. Effort: low–medium. (Deferred: formula
   line already explains weights.)
7. **Language badge** (English / Hinglish detected). Impact: medium for the Round 1
   story, low for judging. Deferred.
8. **Vitest for meter/copy.** Optional in spec. Deferred until deploy is done.
9. **Rate limiting / abuse guard on the public LLM endpoint.** Impact: medium
   production hygiene. Deferred; note in deploy checklist.
10. **App/design matrices.** Explicitly Round 3; do not build.

## What not to do

- Do not add a second endpoint, login, saved history, or a database beyond SQLite.
- Do not let the model write the brief.
- Do not rename slots or lexicon terms; do not invent test verdicts.
- Do not cut sorting, quote verification, slot coverage, or edit-and-copy.
- Do not restyle the landing page; the Flowmead contract is already met.

## This session's plan (implemented after this audit)

P0 (submission risk, code-side)
1. Fixed desktop shell + lexicon panel + contrast + mobile heading.
2. Checklist wrapping, question slot names, question order, Missing → question.
3. Loading elapsed/slow hint + 30s model timeout.
4. Follow-up merge + diff (client-side composition, same `/analyse`).
5. Runtime response validation.
6. Correct model disclosure in README + landing footer + metadata; prewarm API.
7. Measured 5-case regression table + submission notes in `SUBMISSION.md`.

P1 (user/account actions, cannot be done from code)
8. Deploy API to Render, frontend to Vercel, set env vars, warm, incognito test.
9. Replace placeholder lexicon/slots with the authentic Round 1 files if available.
10. Write the 6-page PDF from the measured results.

## Acceptance criteria

- `pytest -q` green (≥33 tests), `npm run build` green.
- `/app` at 1440: `documentElement.scrollHeight == innerHeight`; request pane top
  unchanged after scrolling results 1200px; left dead space < 250px.
- First test through the UI: 13.0%, 1/4 blockers, Deliverables confirmed,
  modern + quickly Unclear, 5–8 questions.
- Checklist: 0 clipped inputs; every item wraps to full text.
- Questions: 0 raw `slot_id` strings; deadline question before content questions.
- Follow-up: merge answers → diff panel lists changed slots + still-open count;
  request text contains the answers; highlighting works on an answer quote.
- Landing: exactly one `a[href="/app"]`; footer model line accurate.
- Mobile 390: no horizontal overflow; shell scrolls as a document.
