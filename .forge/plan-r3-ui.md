# ScopeLens UI upgrade — implementation plan (Round 2)

**Status:** implemented 7 Dec 2026 — Phases A, B1/B2, C0–C6 done and verified
(see `.forge/verification-r3.md`); B3 (grass/marquee polish) deferred to P1.
Screenshots in `.forge/shots/`.
**Inputs:** `.forge/audit-r3-ui.md`, `doc-codeastra.md`,
`.forge/round1-plan.md` (the exact Round 1 PDF text), measured CDP runs.
**Flow:** plan → build → test → check → verify → polish.
**Target:** P0 verified by Mon 7 Dec evening; submission gate Tue 8 Dec
09:00 IST. P1 only after P0 is safe.

---

## 0. Preconditions and guardrails

- Working directory: `C:\Users\kirti\Downloads\codeastra`.
- Read `.forge/plan.md` (Round 2 pass, complete), `.forge/verification-r2.md`,
  and `.forge/audit-r3-ui.md` before editing.
- Run the current tests once before editing:
  `.venv\Scripts\python -m pytest -q` (expect 36 passed).
- Run `npm run build` in `frontend/` once before editing (expect 5 routes).
- **Do not run git.** No commits, no branches. Changes stay in the working
  tree; the user ships when ready.
- Never edit `tests/acceptance`; backend tests live in `tests/`.
- Keep the first-test contract: **13.0%, 1/4 blockers, 1/12 confirmed,
  `modern` and `quickly` surfaced**.
- Keep exactly **one** `/app` link on the landing.
- Never remove the deterministic fallback; the page must work with no Groq key.
- No new endpoint, no login, no saved history, no model-written brief.
- Keep the existing Flowmead visual world (blue field, Newsreader serif,
  grass) — this is a correction pass, not a redesign.

---

## 1. Definition of done (P0)

Each item is checkable by a command or a CDP probe.

1. Root font size at 1440/1280/1100/1025/1024/950/901/900/561/560/390 is
   `10px` (or 10–11.5px above 1440), with no 1px-viewport jump > 20%.
2. At 1100: request ≥ 16px, point quote ≥ 14px, labels ≥ 12px, tags ≥ 11px.
3. Zero WCAG AA contrast failures for visible text at 1440/1100/390
   (normal 4.5:1, large 3:1), using the contrast walker.
4. Landing has exactly one `/app` link; it opens `/app?run=first`; the first
   test result is visible without extra clicks.
5. The landing contains no unmeasured number: `+18%` is gone or explicitly
   labelled illustrative; the measured `13.0% → 56.5%` story is present.
6. `/app` exposes the editable brief/checklist/questions and a copy action
   without scrolling past the 12 point cards; the score and points remain
   reachable in one click.
7. “Next Step” is a button that focuses the top question.
8. Missing/Unclear sidebar rows are actionable (click → focus their question);
   status is not conveyed by color alone.
9. Examples are labelled by test case, not `Example 1…5`.
10. `npm run build` passes; `pytest -q` passes; the first test and follow-up
    still produce 13.0%/1-4 and 56.5%/0 blockers.
11. The first test returns 5–8 questions **including the style question for
    “modern”**, after the content questions and before budget; ranks are 1..N.
12. No horizontal overflow at 390/560/900/1100/1440.

---

## 1a. Exact-doc alignment (checked 7 Dec 2026)

The exact Round 1 text is now saved at `.forge/round1-plan.md`. Cross-check
against the live API (`POST /analyse`, first test, 7 Dec 2026) and
`doc-codeastra.md`:

| Exact-doc claim | Current state | Action |
|---|---|---|
| First test 1/12, deliverables Confirmed, "modern"/"quickly" Unclear, rest Missing | **Pass** on the live run: 13.0%, 1/12, deliverables `website`; deadline `quickly`; `modern`; all other slots Missing | Keep; re-check 3× in E2 |
| 5–8 ranked questions, scope → deadline → content → style | Count passes (8), but **no style question**: pages, features, deadline, content, assets, budget, acceptance, approver | **Add C0** |
| Worked example Q5: "Can you share a site you mean by 'modern'?" | Missing: the `modern` Unclear point is unslotted, so `assemble_questions(slots)` never sees it | **Add C0** |
| 12-slot website matrix; app/design are Round 3 | Pass: 12 website slots; only `"website"` is live | Keep; do not claim 11/10 |
| 40+ term lexicon (spec: 52 terms) | 52 terms in `api/lexicon.json`, but reconstructed; authentic `scopelens-lexicon-v1.json` unavailable | Replace if the file arrives; otherwise disclose provenance |
| Model: Llama 3.3 70B Versatile, exact | Groq's model list on 7 Dec 2026 has 11 models and **no Llama 3.3 70B**; API uses `openai/gpt-oss-120b` | Keep the substitute, disclose in README/PDF (already done); `GROQ_MODEL` remains |
| One page | App workspace is one page; the repo splits `/` landing + `/app` product | Submit `/app?run=first` as the live link; landing is marketing; no IA change unless strict one-page is demanded |
| Follow-up merge, export pack, audit chain | Implemented and verified | Keep |
| Pytest suite; Vitest optional | 36 pytest pass; no Vitest | No action; spec says Vitest only if time remains |
| Fresh public `scopelens` repo, live URL, 6-page PDF | Not done; work is uncommitted; no live URL | User/ship actions in E4 |

The **style question is the only product-code gap** found in this cross-check.
The other mismatches are disclosure, live-link, or operational decisions.

---

## 2. Phase A — Typography and contrast (P0, 2.5 h)

### A1. Fix the root scale

`frontend/src/app/globals.css:19-20, 652-653, 672-673`

Replace:

```css
html { font-size: min(calc(100vw / 144), 11.5px); }
@media (max-width: 900px) { html { font-size: min(calc(100vw / 80), 10px); } }
@media (max-width: 560px) { html { font-size: calc(100vw / 46); } }
```

with a 10px floor:

```css
html { font-size: clamp(10px, 0.694vw, 11.5px); }
@media (max-width: 900px) { html { font-size: 10px; } }
@media (max-width: 560px) { html { font-size: 10px; } }
```

Why: the current formula makes 1rem = 7.1px at 1024, 6.3px at 901, 7.0px at
561, then jumps to 10–12px at 900/560. A 10px floor preserves the 1440 design
(1rem was already 10px there) and removes both cliffs.

Fallback if 10px at 390 causes overflow: `clamp(9.5px, 2.4vw, 10px)` at
≤560; never below 9.5px. Test before accepting.

### A2. Raise the smallest text

Keep rem sizes, but set these floors (at 10px root):

| Selector | Current | New | Target |
|---|---|---|---|
| `.request-textarea` / `fontSize` | 1.55rem (15.5px) | 1.65rem (16.5px) | ≥16px |
| `.slot-name` | 1.22rem | unchanged 12.2px | ≥12px |
| `.slot-blocker` | .9rem (9px) | 1.1rem (11px) | ≥11px |
| `.point-tag` | 1rem (10px) | 1.1rem (11px) | ≥11px |
| `.side-label` | .98rem (9.8px) | 1.2rem (12px) | ≥12px |
| `.props-label` | 1.1rem (11px) | 1.2rem (12px) | ≥12px |
| `.rp-examples-label` | 1.15rem (11.5px) | 1.2rem (12px) | ≥12px |
| `.pipe-sub` | .98rem (9.8px) | 1.05rem (10.5px) | ≥10.5px |
| `.panel-sub` | 1.35rem scoped; 1rem elsewhere | 1.35rem globally | ≥13px |
| `.point-quote` | 1.3rem (13px) | 1.4rem (14px) | ≥14px |
| `.point-expl` | 1.18rem (11.8px) | 1.3rem (13px) | ≥13px |
| `.rp-count` | 1.15rem | unchanged 11.5px | ≥11px |
| `.ed-closes`, `.ed-meta` | 1.2/1.25rem | unchanged | ≥12px |

`panel-sub` is currently styled only as `.panel-head .panel-sub` at
`globals.css:544`; `CompletenessMeter` and `Followup` use it outside
`.panel-head` and inherit 10px. Replace the scoped selector with a global
`.panel-sub` rule (or add one after it) so every subtitle gets 1.35rem and
`var(--muted-soft)`.

### A3. Contrast tokens

Add to `:root`:

```css
--muted: #5c5c64;      /* 6.5:1 on white */
--muted-soft: #6b6b75; /* 5.3:1 on white */
--green-ink: #0f7a3c;  /* 5.5:1 on white, white on it */
--amber-ink: #9a6400;  /* 5.0:1 on white */
```

Replace (same selectors, no layout change):

| Old | New | Where |
|---|---|---|
| `#8f8f98` | `var(--muted-soft)` | crumbs, pipe-sub, save-status.saving, props-label, panel-sub, meter-sub, point-expl, ed-tab, ed-meta, export-note, rp-examples-label, diff-before/arrow |
| `#a3a3ab` | `var(--muted-soft)` or `var(--muted)` | side-label (muted), rp-count, props-empty, point-quote.none, points-empty, ed-empty, slot-empty, ed-tbc |
| `#8d8d94` | `var(--muted-soft)` | `.side-search` placeholder |
| `#a8a8b0` | `var(--muted-soft)` | `.kbd` |
| `#17994a` | `var(--green-ink)` | `.verify-pill[done]`, `.save-status.saved`, `.meter-score.green`, `.btn-copy.green`, slot/pipe dots |
| `#c98a12` | `var(--amber-ink)` | `.meter-score.amber` |
| `#8b5cf6` | `var(--blue)` | `.verify-pill` running state; Copy questions button |

Green fills with white text: use `--green-ink` (#0f7a3c) so white text is
5.5:1. Do not keep `#17994a` behind white text at 12–13px (3.69:1).

Export buttons: change `ExportBar.tsx:127-131` classes from
`ink/green/violet` to `ink/blue/blue`; keep `grey` for the download. Remove
`.btn-copy.green` and `.btn-copy.violet` from `globals.css:639` if unused.
This keeps the semantic green for status only and fixes the violet 4.23:1.

### A4. Verify

- Re-run the font audit at 1440/1280/1100/1025/1024/950/901/900/561/560/390.
- Re-run the contrast walker at 1440/1100/390; expect 0 failures.
- Screenshot 1100 and 950; compare with
  `%TEMP%\opencode\audit-font-1100.png` / `audit-font-950.png`.
- Check 390 for horizontal overflow (`scrollWidth <= clientWidth`).

**Risk:** the landing's hero and dashboard grow at 1100/1024 because the rem
floor is higher than the old 7–8px root. Test 1024/1100/1200; if the dashboard
overflows, add `width: min(98rem, calc(100vw - 2.8rem))` (already max-width) and
reduce the hero min-height only if needed. Do not reintroduce a sub-10px root.

---

## 3. Phase B — Landing first impression (P0, 1 h)

### B1. CTA lands on the result

`frontend/src/app/page.tsx:92`

Change `href="/app"` → `href="/app?run=first"`. This is still exactly one
`/app` link. `AnalyzerWorkspace` already handles `run=first` at lines 91-107,
runs the first test, and cleans the URL. The judge sees 13.0% immediately.

Keep the empty-state “Run the first test” button for cleared sessions.

### B2. Remove the fabricated metric

`frontend/src/components/UseCaseCards.tsx:493-552, 594-609`

- Add constants: `const MEASURED_BEFORE = 13.0; const MEASURED_AFTER = 56.5;
  const MEASURED_ANSWERS = 4;`
- Replace the `+${piecewise(f, 4, 18, 27)}%` text with the measured story:
  - default: `13.0% → 56.5%`
  - label: `Measured on the Round 2 test set · 4 answers`
  - if `live` is ever passed: show `live.score`/`live.confirmed` as today.
- Keep the curve as a visual; remove `piecewise` from any displayed number.
  If `piecewise` is still needed for the hover pill’s “of 12 slots”, use a
  single measured sequence (1 → 12) and label it “slots covered”, not “%”.
- Update the card copy to: “Answer the top questions and watch a vague ask
  become buildable — measured 13.0% → 56.5% after four answers.”

`grep -R "+18%" frontend/src` must return nothing.

### B3. Grass / marquee composition (P0 if quick, else P1)

- `.logos` sits at `z-index:30`, the grass canvas at `z-index:20`; the chips
  are above the grass but white-on-green, and the 12%/88% mask cuts the edge
  chips. Add a solid navy strip or a stronger scrim behind the marquee, or move
  the marquee to the blue band above the grass.
- `.marquee-toggle` is at `bottom:10.8rem`, `.logos` at `bottom:4.4rem`; keep
  them from colliding at 900/560. Test 390/560/900.
- Do not change the hero's blue/serif identity.

### B4. Verify

- Count `/app` links in the rendered landing: exactly one.
- Click it; assert the first test result is visible (13.0%, 1/4, 1/12).
- `grep -R "+18%"` → none.
- Screenshot landing 1440 and 390; check chips are readable and not clipped.

---

## 4. Phase C — Results information architecture (P0, 5.3 h)

### C0. Style question from the lexicon (P0, 1 h + 0.3 h tests)

The exact doc’s first-test Q5 is “Can you share a site you mean by ‘modern’?”
The live API returns 8 slot questions and no style question because the
`modern` flag is unslotted. This is a spec gap, not a UI polish item.

- `api/brief.py:67` — `assemble_questions(slots, lexicon_flags=None)`:
  - keep the open-slot questions with their slot rank as sort key;
  - add at most one style question from the **first** `LexiconFlag` with
    `category == "style"`; text: `What do you mean by “modern”? Which
    look/style is meant — can you share a reference?`;
  - `slot_id="style"`; sort key `6.5` (after content_owner/assets, before
    budget); this does not add a 13th coverage slot and does not change the
    score or the 12-slot matrix;
  - sort, take 8, then renumber `rank=1..N`; the UI does not display ranks, so
    the only visible change is one extra question in the right place.
- `api/agent.py:127` — pass `state.get("lexicon_flags", [])` to
  `assemble_questions`.
- `frontend/src/components/BriefEditor.tsx` — `slotNames["style"]` is absent;
  use the fallback label `Style` when `slot_id === "style"`. The question row
  focus works; no sidebar row is needed.
- `tests/test_questions.py` (new) or extend `tests/test_deterministic.py`:
  first test → 5–8 questions, includes a style question, style after content
  and before budget, ranks 1..N, no duplicate ids. Keep the existing
  `assemble_questions(slots)` call working via the optional second argument.
- E2 re-check: the first test’s questions must include the style question and
  still be 5–8.

This is a 1.3h spec fix. It is in the P0 minimum because the exact doc’s
worked example shows the question; without it, the “ranked queue” is
incomplete.

### C1. Top-level Review / Brief & export switch

`frontend/src/components/AnalyzerWorkspace.tsx:304-386`

- Add `const [resultsView, setResultsView] = useState<"review" | "brief">("review")`.
- After `FollowupDiffPanel` and `CompletenessMeter`, render a sticky
  `results-tabs` bar:

```
[ Review (12) ] [ Brief & export (4/6/8) ]
```

- Keep `CompletenessMeter` above the switch so the score is visible in both
  views (it is ~140px tall; it stays).
- `resultsView === "review"` → `PointsPanel` only.
- `resultsView === "brief"` → `BriefEditor` + `ExportBar`.
- Default `review`; `askQuestion()` sets `brief` before setting
  `questionFocus`; the BriefEditor’s existing focus effect (`BriefEditor.tsx:136-149`)
  then switches to the Questions tab and scrolls the row into view.
- CSS: `.results-tabs { position: sticky; top: 0; z-index: 3; background:#fff;
  border-bottom:1px solid #e3e3e8; display:flex; gap:... }`. The right pane
  scrolls; the tabs stay visible. Add `aria-controls` to the tab buttons and a
  `role="tabpanel"` wrapper for the active view.
- Do not unmount the meter; do unmount the inactive view (keeps the DOM short).
  Local editor state (active tab/edit mode) resets on re-mount; the content in
  `a.brief/checklist/questions` is preserved. Document this in a comment.

This is the minimal fix for “the brief is below 10 Missing cards”. The 3-pane
workspace is explicitly Round 3 (Phase D/out of scope) to limit risk.

### C2. Actionable Next Step

`frontend/src/components/CompletenessSummary.tsx:69-72`

- Add `onAskQuestion?: (slotId: string) => void` to props.
- Render the top question as today, plus:

```
<button className="props-next-btn pressable" onClick={() => onAskQuestion(q.slot_id)}>
  Answer this question →
</button>
```

- In `AnalyzerWorkspace`, pass `onAskQuestion={askQuestion}`.
- `askQuestion` switches to the Brief view and focuses the question.
- Style `.props-next-btn` with the blue/ink system, ≥12px, 4.5:1.

### C3. Sidebar as a progress rail

`frontend/src/components/SlotSidebar.tsx`

- Remove `disabled={!slot.quote}` (line 99). In `AnalyzerWorkspace.onSlotSelect`:
  - quote → highlight + scroll (today);
  - no quote but `slot.status` → `askQuestion(slot.id)`;
  - pre-analysis/no status → do nothing.
- Replace the color-only dot with a glyph: `✓` Confirmed, `?` Unclear,
  `✗` Missing, `•` pending. Keep the dot color as a secondary cue; add
  `<span className="sr-only">{status}</span>` for AT.
- Add above the slot list:
  - `confirmed/12 confirmed` + a 12-segment progress bar;
  - a legend: `✓ Confirmed  ? Unclear  ✗ Missing`.
- Remove the dead “How it works” and “Audit log” links from the app sidebar.
  “Audit log” moves to the topbar audit popover (C5); “How it works” is
  available on the landing. Keep “Analyzer” and “Results”.
- Keep the search and ⌘F behavior.

### C4. Meaningful example labels

- Add to `frontend/src/lib/examples.ts`:
  `EXAMPLE_TITLES = ["Vague one-liner", "Pages + deadline", "App request",
  "Hinglish", "Relative date"]`.
- `RequestPane` prop `exampleTitles?: string[]`; render
  `exampleTitles[index] ?? \`Example ${index + 1}\``.
- Pass `EXAMPLE_TITLES` from `AnalyzerWorkspace`.
- Keep the full text in `title` and `aria-label`.
- The `.rp-examples` row scrolls horizontally; verify the 5 longer labels do
  not clip at 1100/390.

### C5. Toolbar cleanup and audit popover

`AnalyzerWorkspace.tsx:174-252`

- Remove the health dot (`:177-182`); the error banner already reports API
  failure.
- Remove the A−/A+ zoom pill (`:226-234`) and the `fontSize` state; pass
  `fontSize={1.65}` (or remove the prop and make the default 1.65). The request
  text should be legible without a zoom control.
- Remove “Load example” and `cycleExample` (`:66-71, 235-237`); the labelled
  chips are the example menu.
- Change `save-status` from `Audit logged · <hash>` to a button
  `Audit logged` (≥12px, `--muted-soft`/`--ink`) that opens an audit dialog:
  - `audit_id` (full)
  - “HMAC-SHA256 chain verified”
  - “Readable request text is not stored.”
  - model id (P1) / “Rules only” if available
  - a `Close` button.
  Use a native `<dialog>` with `showModal()`; add `components/AuditDialog.tsx`.
  If time is tight: keep the text “Audit logged” and put the id in `title`,
  with no dialog.
- Update `tb-title` to `Request + follow-up` when the text contains the marker,
  else `Scope review` after a response, else `New request`.
- Keep undo/redo and Analyze. The toolbar becomes 4 controls, not 6.

### C6. Evidence affordance

`RequestPane.tsx:91-100`

- Keep `Evidence` disabled until a highlight, but add
  `title="Click any point to see its exact quote"` and a visible hint under the
  request card when no highlight: “Select a point on the right to see its
  quote in context.”
- When a point is selected, the existing mode switch + scroll is good; add the
  span to the evidence note: `Span {start}–{end}` (the API already returns it).
- Optional: pulse the `<mark>` for 600ms; respect reduced motion.

### C7. Verify

- At 1440: the brief is one click from the score; the export is one more.
- At 1100: no overflow; the sticky tabs work; the right pane scrolls.
- Missing card → Brief view → Questions tab → focused row; the sidebar Missing
  row does the same.
- Next Step button → focused Q1.
- `?run=first` → 13.0%.
- Screenshots: `r3-review-1440`, `r3-brief-1440`, `r3-brief-1100`,
  `r3-missing-focus`, `r3-audit-dialog`.

---

## 5. Phase D — P1 product depth (post-submission, 6–8 h)

Do not start until Phase E passes and the submission is safe. Each item is
independent; ship in this order.

### D1. Verification log (backend + UI, 2 h + 1 h)

- `api/agent.py`: keep the `VerifiedPoint` results from `verify_points`; add
  `verification = {proposed, verified, dropped: [{slot_id, quote, reason}]}` to
  `AgentState` and the response.
- `api/models.py`: add `VerificationSummary` / `DroppedPoint`; add
  `verification` to `AnalyzeResponse`.
- `api/main.py`: pass it through.
- `api/verify.py:113` already has `get_dropped_points`; use it.
- `tests/test_verification.py`: counts; no request text in the audit; dropped
  reason; model-failure path.
- UI `PointsPanel`: under the header, “Model proposed 5 · 3 verified · 2
  rejected” with a `<details>` listing rejected quotes and “quote not found”.
  This proves the quote-or-reject layer and the LLM call.

### D2. “Why this verdict?” drawer (backend + UI, 2 h + 2 h)

- `api/slots.json` already has `definition` and `confirmed_when`; add them to
  `SlotResult` (`api/models.py:67`) and the response. `api/slots.py` loads them.
- UI: each `point-card` gets a “Why?” toggle showing:
  - definition
  - `confirmed_when` pass rule
  - exact quote + span
  - source (`model` / `rules` / `lexicon`)
- This is the product’s moat; it turns the cards into an explainable audit.

### D3. Model / fallback status (1 h)

- `extract_node` returns an `error` but `api/main.py:59-69` drops it. Add
  `model` and `model_status` (`ok` / `unavailable` / `invalid`) to the response.
- UI: the verify pill shows “Quotes verified · gpt-oss-120b” or “Rules only —
  model unavailable” with a tooltip. This prevents the judge from thinking the
  model ran when it did not.

### D4. Score explainer (1 h, no backend)

- `CompletenessMeter`: make the score a `<details>`/popover with the weight
  table:
  - blocker ×3, other scope/deadline ×2, content/style/budget ×1
  - `earned / total = score`
  - per-category counts.
- Derive weights from `response.slots` (`blocker`, `category`); no API change.
- This explains 3/23 = 13.0% exactly.

### D5. Per-tab copy + sticky export (1–2 h)

- Move `buildMarkdown` / `briefText` / `checklistText` / `questionsText` into
  `frontend/src/lib/export.ts`.
- `ExportBar` imports them; `BriefEditor` gets optional `onCopyBrief`,
  `onCopyChecklist`, `onCopyQuestions` (or a `copy` icon per tab header).
- Add a sticky “Download Markdown” button in the results-tabs header.
- The spec’s “copy each output separately” becomes one click per tab.

### D6. Client-ready preview (2–3 h)

- `BriefPreviewDialog`: a clean document (request, score, brief, checklist,
  questions) with “Copy as email” and “Print” (`window.print()`).
- Print CSS: hide the app chrome, show the preview.
- This makes the output feel usable beyond the dashboard.

### D7. Landing hero recomposition (2 h)

- Raise the hero min-height / reduce the grass overlay so the dashboard’s
  points row is visible; or add a second product frame in “How it works” that
  shows Confirmed/Unclear/Missing + the brief.
- Move the marquee above the grass or add a solid navy strip.
- Replace the abstract “How it works” diagrams with real UI snippets if time.
- Keep the one `/app` link.

### D8. Follow-up diff table (1–2 h)

- Before/after columns, green arrows, still-open progress bar, “copy diff”.
- The current list is good; make the 56.5% story visual.

### D9. Empty state (1 h)

- 3-step guide (Paste → Verify → Edit & export), “Run the first test” primary,
  “Paste your own” secondary, and a ghost preview of the three columns.
- Since the CTA now lands on `?run=first`, this is for cleared sessions.

---

## 6. Phase E — Verification and submission gate (1.5 h)

### E1. Automated

```powershell
cd C:\Users\kirti\Downloads\codeastra
.venv\Scripts\python -m pytest -q          # 36 passed (+ new P1)
cd frontend
npm run build                             # 5 routes
```

### E2. CDP matrix

- Root font/request/slot/tag sizes at 1440/1280/1100/1025/1024/950/901/900/
  561/560/390; no cliff >20%; no horizontal overflow.
- Contrast walker at 1440/1100/390; 0 failures.
- First test 3× → 13.0%, 1/4, 1/12 each time; if model variance appears, log
  it and decide whether the demo deep link needs a deterministic fallback
  (do not fake a model tag).
- First test questions → 5–8, includes the “modern” style question after
  content and before budget, ranks 1..N, no duplicate slot ids.
- Follow-up merge → 56.5%, 0 blockers, 4 changed, diff panel.
- Missing card → Brief view → Questions focus.
- Next Step → Q1 focus.
- Sidebar Missing row → Q1 focus.
- `?run=first` → result visible.
- Landing exactly one `/app` link; no `+18%`.
- 390/560/900/1100/1440 screenshots.

### E3. Docs

- Update `.forge/verification-r2.md` → `.forge/verification-r3.md` with the new
  measured numbers and screenshot paths.
- Update `README.md` / `SUBMISSION.md` only if the numbers or claims changed;
  keep `13.0%`, `56.5%`, the model disclosure, and the reconstructed-data
  provenance wording.
- Add the new screenshots to the submission evidence.

### E4. Submission gate (user actions, not this plan)

- Deploy API (Render) + frontend (Vercel); set `GROQ_API_KEY`,
  `SCOPELENS_HMAC_SECRET`, `SCOPELENS_CORS_ORIGINS`,
  `NEXT_PUBLIC_API_URL`.
- Fill live links in `SUBMISSION.md`; write the 6-page PDF.
- Replace reconstructed `api/lexicon.json` / `api/slots.json` if the authentic
  Round 1 files arrive; re-run tests and the first test.

---

## 7. File-by-file change list (P0)

| File | Change | Risk |
|---|---|---|
| `frontend/src/app/globals.css` | root clamp + media floors; contrast tokens; sizes; `.results-tabs`, `.slot-progress`, `.slot-glyph`, `.props-next-btn`, audit dialog, remove green/violet copy | Medium (layout at 1024/560) |
| `frontend/src/components/AnalyzerWorkspace.tsx` | resultsView state; askQuestion switch; onSlotSelect; remove health/zoom/load-example; audit dialog; title | Medium |
| `frontend/src/components/SlotSidebar.tsx` | remove disabled; status glyph; progress + legend; remove dead links | Low |
| `frontend/src/components/CompletenessSummary.tsx` | onAskQuestion + button | Low |
| `frontend/src/components/RequestPane.tsx` | exampleTitles; default font 1.65; evidence hint/span | Low |
| `frontend/src/components/ExportBar.tsx` | classes ink/blue/blue/grey | Low |
| `frontend/src/app/page.tsx` | `/app?run=first` | Low |
| `frontend/src/components/UseCaseCards.tsx` | measured constants; remove +18%; copy | Low |
| `frontend/src/lib/examples.ts` | `EXAMPLE_TITLES` | Low |
| `frontend/src/components/AuditDialog.tsx` | new dialog (or defer) | Low |
| `frontend/src/app/globals.css` | remove `.btn-copy.green/.violet` if unused | Low |
| `api/brief.py` | optional lexicon_flags; style question; renumber ranks | Medium |
| `api/agent.py` | pass lexicon_flags to `assemble_questions` | Low |
| `tests/test_deterministic.py` / `tests/test_questions.py` | style question, order, 5–8, ranks | Low |
| `frontend/src/components/BriefEditor.tsx` | `Style` fallback label for the style question | Low |

P1 backend files: `api/models.py`, `api/agent.py`, `api/main.py`,
`api/verify.py`, `api/slots.py`, `tests/test_verification.py`;
P1 frontend: `frontend/src/lib/types.ts`, `PointsPanel.tsx`,
`CompletenessMeter.tsx`, `BriefEditor.tsx`, `ExportBar.tsx`,
`frontend/src/lib/export.ts`, `AuditDialog.tsx`.

---

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Root 10px makes the landing/app overflow at 1024/390 | Test 1024/1100/390 first; use max-width caps; if needed, `clamp(9.5px, 2.4vw, 10px)` at ≤560; never below 9.5px |
| BriefEditor unmount loses local tab/edit state | Content is in `a.brief/checklist/questions`; only UI state resets. Add a comment; test switching |
| `?run=first` triggers a cold model call every landing click | Landing prewarm exists; deterministic fallback works; 2s loading state; do not remove |
| First test varies with the live model | Run 3×; if variance, keep the deterministic fallback and document; do not fake AI tags |
| P1 schema changes break 36 tests | Do P1 after P0 verification; add tests first; run `pytest -q` |
| Contrast script false positives on gradients | Skip `.app-header`, `.site-footer`, `.demo`; inspect remaining manually |
| Removing health dot hides API failure | Error banner + retry remain; audit dialog can show “API live” |
| Copy button class change changes visual hierarchy | Use ink for the primary, blue for secondary, grey for download; screenshot |

## 9. Rollback

- No git; keep a copy of the pre-change files in
  `%TEMP%\opencode\r3-backup\` (globals.css, AnalyzerWorkspace.tsx,
  SlotSidebar.tsx, CompletenessSummary.tsx, RequestPane.tsx, ExportBar.tsx,
  page.tsx, UseCaseCards.tsx, examples.ts).
- Each phase is independently revertible; CSS tokens are additive.
- If the root change fails, revert only the three `html` rules; the contrast
  and component changes remain valid.
- If P1 backend changes fail, revert `api/` files and keep the P0 UI.

## 10. Time budget and order

| Phase | Hours | When |
|---|---|---|
| A. Typography + contrast | 2.5 | First — biggest perceived-quality win |
| B. Landing CTA + measured metric | 1.0 | After A |
| C0. Style question (backend + test) | 1.3 | Before C1 — spec gap |
| C1. Review/Brief switch | 1.5 | After C0 |
| C2. Next Step button | 0.3 | With C1 |
| C3. Sidebar rail | 0.7 | With C1 |
| C4. Example labels | 0.2 | With C1 |
| C5. Toolbar + audit dialog | 1.0 | After C3; drop dialog if tight |
| C6. Evidence hint | 0.3 | With C4 |
| E. Verification | 1.5 | Before submission |
| **P0 total** | **~10.3** | Today; stop by 22:00 IST |
| D. P1 depth | 6–8 | Only after P0 + submission safe / Round 3 |

If only ~8 hours are available, ship **A + B + C0 + C1 + E** (~7.8h with
C2/C3/C4/C5/C6 deferred); at minimum do A + B + C0 + E (~6.3h). Do not start
P1 before the submission gate. The toolbar cleanup and audit dialog can wait;
a readable app with the brief one click away is worth more than a perfect
audit popover, but the style question is not optional — it is in the exact
doc’s worked example.

## 11. Approval needed

1. Approve this plan and the P0 scope, **including C0** — add the missing
   style question (“Can you share a site you mean by ‘modern’?”) from the
   lexicon; it is in the exact doc’s worked example and is the one real
   product-code gap found in the cross-check.
2. Approve the landing CTA on `?run=first` and submit **`/app?run=first` as the
   live product link**. The app workspace is the spec’s “one page”; the landing
   stays as the marketing page, so the judge lands on the product.
3. Approve the model disclosure: Groq no longer serves Llama 3.3 70B (verified
   on the model list, 7 Dec 2026). The API uses `openai/gpt-oss-120b` with
   JSON mode/temp 0 and `GROQ_MODEL` override; README/PDF must say so and must
   not claim Llama.
4. Approve removing the A−/A+ zoom and health dot from the app toolbar.
5. Approve P1 only after P0 + submission; or say “do P1 now” if you want the
   verification log / why-this-verdict before the deadline (not recommended).
6. If you have the authentic `scopelens-lexicon-v1.json`,
   `scopelens-website-slots-v1.json`, or the Round 1 PDF, share them before
   P1; the “why this verdict” drawer needs the real definitions.

**No source changes until this plan is approved.**
