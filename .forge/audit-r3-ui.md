# ScopeLens — brutal UI audit (Round 2, 7 Dec 2026)

**Scope:** the live `/` landing and `/app` workspace, against `doc-codeastra.md`
and the judge's 7-step flow (§4). Read-only audit; no source files changed.

## Verdict

The product is real and the landing has a distinctive identity. The **app** is
the weak half: it looks like a developer dashboard, the core output (the brief
the judge must edit and copy) is three screens below the fold, the text is
unreadably small on common laptop widths, 20 text styles fail WCAG AA contrast,
and the landing shows a **fabricated metric** that the spec explicitly forbids.

- **Product / spec compliance:** 8/10 — all 7 features exist, the deterministic
  layer is real, the first test is 13.0%, the follow-up merge works.
- **App UI / craft:** 5.5/10 — strong components, weak information architecture,
  typography and accessibility.
- **Landing UI / craft:** 8/10 — memorable, but the hero is clipped, the grass
  covers the example chips, and the "+18%" chart is not measured.
- **Judge's first 30 seconds:** 5/10 — the landing CTA opens an **empty** app;
  the judge sees a score and 10 gray "Missing" cards before the editable brief.

The gap is not "add more features". It is **make the existing value visible,
readable, and trustworthy in the first screen**.

---

## What is genuinely strong (do not lose it)

- Split IA: `/` is a standalone landing; `/app` is the tool; exactly one `/app`
  link. The spec's "one page" is respected without making the landing a demo.
- The first-test contract works: 13.0%, 1/4 blockers, 1/12 slots, `modern` and
  `quickly` surfaced. That is the product's "aha" number.
- The deterministic layer is visible in the data: `source=model` → blue **AI**
  tag, quote spans, quote-or-reject, 12-slot matrix, blocker-weighted score.
- Follow-up merge is a real differentiator: 4 slots flipped, 0 blockers open,
  before→after list, still-open list, Markdown export section.
- The landing's blue field + Newsreader serif + grass is not a template. Keep
  the world; fix the composition.
- 36 pytest tests pass; `npm run build` passes; no blank page without a key.

---

## Evidence (measured, not opinion)

### 1. The root font-size formula creates two cliffs

`frontend/src/app/globals.css:19-20` sets
`html { font-size: min(calc(100vw / 144), 11.5px); }`.
`@media (max-width: 900px)` resets it to `min(calc(100vw / 80), 10px)`
(`globals.css:652-653`), and `@media (max-width: 560px)` resets it to
`calc(100vw / 46)` (`globals.css:672-673`).

Measured on the live `/app` with `?run=first` (Chrome, deviceScaleFactor 1):

| Viewport | root | request text | slot name | point quote | tag | elements < 11px |
|---|---|---|---|---|---|---|
| 1440 | 10.0px | 15.5px | 12.2px | 13.0px | 10.0px | 31 |
| 1280 | 8.9px | 13.8px | 10.8px | 11.6px | 8.9px | — |
| 1100 | 7.6px | **11.8px** | **9.3px** | **9.9px** | **7.6px** | **133** |
| 1025 | 7.1px | **11.0px** | **8.7px** | **9.3px** | **7.1px** | — |
| 950 | 6.6px | **10.2px** | **8.0px** | **8.6px** | **6.6px** | — |
| 901 | 6.3px | **9.7px** | **7.6px** | **8.1px** | **6.3px** | — |
| 900 | 10.0px | **15.5px** | **12.2px** | **13.0px** | **10.0px** | — |
| 561 | 7.0px | **10.9px** | **8.6px** | **9.1px** | **7.0px** | — |
| 560 | 12.2px | **18.9px** | **14.9px** | **15.8px** | **12.2px** | — |
| 390 | 8.5px | 13.1px | 10.3px | 11.0px | 8.5px | 76 |

Two 1px viewport changes cause huge jumps:

- **901 → 900px:** request text 9.7px → 15.5px (+60%), slot name 7.6px → 12.2px.
- **561 → 560px:** request text 10.9px → 18.9px (+74%), slot name 8.6px → 14.9px.
- **1025 → 1024px:** the layout stacks, but the root stays 7.1px; the text does
  not get bigger when the layout becomes mobile.
- **Landing at 950 → 900px:** h1 42.9px → 65px (+52%), hero height 701px →
  1311px (+87%). A 1px resize almost doubles the hero.

This is not a nitpick. At 1100px — a normal 13" laptop window — the request is
11.8px, the slot navigation is 9.3px, and the "BLOCKER" label is 6.9px. The
judge is being asked to read the product's core evidence at caption size.

**Fix:** remove the `100vw/144` formula. Use a fixed 10px root (the design was
tuned at 10px = 1rem at 1440) or `clamp(10px, 0.694vw, 11.5px)`, and set the
900/560 media queries to a 10px floor. Then use per-element `clamp()` for the
hero and display numbers. Re-measure at 1100, 950, 901, 900, 561, 560, 390.
Target: request ≥16px, body ≥14px, labels ≥12px, tags ≥11px at every width.

### 2. Twenty text styles fail WCAG AA at 1440 (19 at 1100)

Measured with a contrast walker on `/app?run=first`:

| Element | Color | Background | Ratio | Needed |
|---|---|---|---|---|
| Sidebar labels (`OVERVIEW`, `REQUEST SLOTS`) | `#a3a3ab` | `#f8f8f6` | **2.36** | 4.5 |
| `⌘ F` hint | `#a8a8b0` | `#fff` | **2.36** | 4.5 |
| Character count `31 / 10,000` | `#a3a3ab` | `#fff` | **2.50** | 4.5 |
| "No matching quote found" | `#a3a3ab` | `#f3f3f5` | **~2.2** | 4.5 |
| Panel subtitles, tabs, pipe subs, meter sub | `#8f8f98` | `#fff` | **3.21** | 4.5 |
| "Audit logged · …" | `#17994a` | `#fff` | **3.69** | 4.5 |
| White on green "Copy checklist" | `#fff` | `#17994a` | **3.69** | 4.5 |
| White on violet "Copy questions" | `#fff` | `#8b5cf6` | **4.23** | 4.5 |
| Amber score (`#c98a12`) | `#c98a12` | `#fff` | **2.95** | 3.0 (large) |

Counts: **20 failures at 1440**, **19 at 1100**, **13 at 390**. The previous
"Web Interface Guidelines pass" did not catch these because the failing text is
small (9–13.5px) and the muted grays look "designed".

**Fix:** darken muted text to `#5c5c64`/`#6b6b75`; use `#0f7a3c` for green text
and either darken the green buttons or use dark text; replace the violet
"Copy questions" with the blue/ink system; darken amber to `#9a6400`; make
`No matching quote found` `#6b6b75` on `#f3f3f5`. Add a contrast check to the
verification script so it cannot regress.

### 3. The landing shows a number that is not measured

`frontend/src/components/UseCaseCards.tsx:459-551` renders a "Completeness
Trend" chart with `+18%` / "Slots confirmed". The value comes from
`piecewise(f, 4, 18, 27)` — an interpolation for the hover animation, not a
measurement. `live` is always `null` (`page.tsx:150`).

The spec says: **"Real measured numbers only — never invent them."** This is a
credibility risk with a judge who reads the spec.

**Fix:** replace the chart copy with the real Round 2 measurement:
`13.0% → 56.5% after 4 answers` (or the five-case table), labelled
"Measured on the Round 2 test set". Keep the curve as a visual, but remove the
`+18%` stat and any number that is not in the test results.

### 4. Structural: the brief is below the fold, the left column is a hole

`AnalyzerWorkspace.tsx:351-385` renders, in order:
`CompletenessMeter` → `PointsPanel` (12 cards, 10 Missing) → `BriefEditor` →
`ExportBar`.

At 1440×1000 the left column ends around y=950 while the right column continues
for another 1,000px. The result is a large dotted empty area on the left and the
editable brief/export off-screen on the right. The judge's required action
"edit the result and copy it" is the least discoverable part of the app.

The 3-column points grid makes it worse: 1 Confirmed card, 2 Unclear, 10
Missing. The Missing column is a 10-card wall of near-identical gray cards.

**Fix (minimal):** a top-level sticky `Review / Brief / Export` switch at the
top of the right column, or move `BriefEditor` into the left column under the
request (the left column has the room). Keep the score/points on the right.
**Fix (better):** a 3-pane workspace at ≥1200px: slots rail | request + brief |
score + points. At <1200px, stack with a sticky "Review / Brief" switch.

### 5. Dead ends and developer artifacts

- `SlotSidebar.tsx:99` sets `disabled={!slot.quote}`. Ten of twelve Missing
  rows are **dead**; clicking a Missing slot does nothing. The sidebar looks
  like navigation but is not.
- `SlotSidebar.tsx:71-90`: "How it works" leaves `/app` for the landing;
  "Audit log" leaves `/app` for the landing footer. A judge clicking "Audit log"
  expects an audit log, not a footer.
- `CompletenessSummary.tsx:69-72`: "Next Step" is a read-only box. The most
  important question is not clickable.
- `AnalyzerWorkspace.tsx:205-213`: "Audit logged · e54990da" is a developer
  hash in the toolbar. `:177-182` the health dot is an unlabeled developer
  indicator. `:226-234` A−/A+ zoom is a gimmick that controls only the request
  font. `:235-237` "Load example" duplicates the example chips.
- `RequestPane.tsx:174`: examples are labelled "Example 1…5". The landing
  already has meaningful labels in `EXAMPLE_LABELS`; the app should use them
  ("Vague one-liner", "Pages + deadline", "Hinglish", "Relative date").
- `RequestPane.tsx:91-100`: "Evidence" is disabled until a point is clicked,
  so it looks broken on first load.
- `AnalyzerWorkspace.tsx:387-402`: the empty state is a plain panel with one
  button; the landing CTA opens this state, so the judge's first click is a
  blank workspace instead of the 13.0% demo.

### 6. The landing hero hides the product

`page.tsx:92` opens `/app` (empty). `page.tsx:101-129` places `DemoDashboard`,
`GrassCanvas`, the "Pause motion" pill, and the example marquee in the same
bottom band. The grass covers the marquee chips (the left chip is cut off, the
right chip is cut off), and the dashboard crop shows only the score/completeness
panel — not the Confirmed/Unclear/Missing points or the brief. The hero sells
"13.0%", not "verified brief".

**Fix:** point the one `/app` CTA at `/app?run=first` (still one link) so the
judge lands on the result; or keep `/app` but add a "Run the first test" primary
inside the empty state. Recomposition: put the grass behind the dashboard, not
over the chips; show the points/brief in the hero; move "Pause motion" out of
the chip band.

---

## Findings by severity

### P0 — fix before submitting (high impact, low/medium risk)

1. **Font-size cliffs / unreadable 1024–1200.** `globals.css:19-20, 652-653,
   672-673`. Fix the root and re-measure.
2. **Contrast failures.** `globals.css:152, 275, 300, 544, 549-550, 584-585,
   595, 639`; darken muted text, green, violet, amber.
3. **Landing fake `+18%`.** `UseCaseCards.tsx:459-551`, `page.tsx:150`.
   Replace with the measured 13.0% → 56.5% follow-up.
4. **CTA opens an empty app.** `page.tsx:92`. Use `/app?run=first` on the same
   single link; or make the first-test button the primary empty-state action.
5. **Brief/export below the fold.** `AnalyzerWorkspace.tsx:351-385`. Add a
   sticky Review/Brief switch or move the editor into the left column.
6. **Dead sidebar rows.** `SlotSidebar.tsx:99`. Missing/Unclear rows should
   jump to their question or highlight their point; add a status legend.
7. **Dead "Audit log" / "How it works" nav.** `SlotSidebar.tsx:71-90`. Make
   them modals (audit id + HMAC explanation; pipeline explanation) or remove.
8. **Non-actionable "Next Step".** `CompletenessSummary.tsx:69-72`. Add
   "Answer this question →" that focuses Q1; add a copy icon.
9. **Developer artifacts in the toolbar.** `AnalyzerWorkspace.tsx:177-182,
   205-213, 226-237`. Remove health dot; move audit hash into an Audit popover;
   move zoom to an "Aa" menu; replace "Load example" with a labeled menu.
10. **Meaningless example labels.** `RequestPane.tsx:174`. Use
    `EXAMPLE_LABELS` / the five test cases.

### P1 — next (high value, medium effort)

11. **Slot matrix view.** 12 rows: Slot | Status | Evidence | Question. Replace
    the 10-card Missing wall, or offer it as a view toggle. This makes the
    coverage matrix (spec §5.2) tangible.
12. **"Why this verdict?" drawer.** Show `definition`, `confirmed_when`, the
    quote span, and `source` for each slot. `api/slots.json` already has the
    fields; `SlotResult` (`api/models.py:67-79`, `frontend/src/lib/types.ts:15-28`)
    does not expose them. Add them to the response and render an expandable
    row. This is the strongest trust feature you can add.
13. **Verification log.** "Model proposed 5 · 3 verified · 2 rejected" plus the
    rejection reasons. `api/verify.py:113` already has `get_dropped_points`;
    `api/agent.py:79-87` discards them. Add a `verification` summary to
    `AnalyzeResponse` and render it under the points header. This proves the
    quote-or-reject layer and the LLM call in one line.
14. **Model / fallback status.** `extract_node` returns an `error` but
    `api/main.py:59-69` drops it. Add `model` / `model_status` to the response;
    show "gpt-oss-120b" or "Rules only — model unavailable". The verify pill
    currently says "Quotes verified" in both cases.
15. **Score explainer.** Click the score → weight table + exact math
    (`3/23 = 13.0%`). The data is in `CompletenessScore`; no backend change.
16. **Per-tab copy + sticky export.** `ExportBar.tsx:127-155` is at the bottom.
    Put "Copy brief" in the Brief tab header, "Copy checklist" in the Checklist
    header, "Copy questions" in the Questions header, and keep "Download
    Markdown" in a sticky header.
17. **Client-ready preview.** A modal that renders the brief/checklist/questions
    as a clean document with "Copy as email" and "Print / PDF". This makes the
    output feel usable, not just a dashboard widget.
18. **Follow-up diff polish.** Before/after table, still-open progress bar,
    "copy diff". The current list is good but small.
19. **Empty state.** 3-step guide + "Run the first test" primary + "Paste your
    own" secondary; show the 13.0% sample. `AnalyzerWorkspace.tsx:387-402`.
20. **A11y semantics.** Sidebar dots are color-only (`SlotSidebar.tsx:104`);
    add icons/text. RequestPane `role=tab` lacks `aria-controls`; the `⌘F`
    hijack is surprising. Add a legend and a shortcuts help (`?`).

### P2 — Round 3 / after submission

21. 3-pane workspace at ≥1200px (slots | request + brief | score + points).
22. Landing hero recomposition with a full product frame; grass behind, not over.
23. Replace the abstract "How it works" diagrams with real UI snippets.
24. App/design matrices (spec §5.2, Round 3) and Hindi/Hinglish question sets.
25. Vitest for the meter/copy; an axe/contrast CI check.
26. Print stylesheet / PDF export.
27. Keyboard navigation (`j/k`, `e`, `c`) and a command menu.
28. Persist checklist `done` across re-analysis or warn before discarding edits.

---

## What to add, ranked by "judge impact per hour"

1. **Landing CTA → `/app?run=first`** (15 min). The judge sees 13.0% and the
   three columns immediately, not an empty panel.
2. **Font floor + contrast** (2–3 h). The single biggest perceived-quality
   jump; makes 1100px look like 1440px.
3. **Sticky Review / Brief / Export switch** (2–3 h). Makes the editable brief
   and copy actions discoverable without a redesign.
4. **Actionable next question** (30 min). Turn "Next Step" into a button that
   focuses Q1; the core loop becomes obvious.
5. **Sidebar as a real progress rail** (1 h). Missing/Unclear rows click to
   their question; add a 12-slot progress ring and a legend.
6. **Measured landing story** (30 min). Replace `+18%` with
   `13.0% → 56.5% after 4 answers`; honest and more compelling.
7. **Verification log** (2 h backend + 1 h UI). "3 verified · 2 rejected" is
   the proof that the deterministic layer is real.
8. **Why-this-verdict drawer** (2 h backend + 2 h UI). Slot definition, pass
   rule, quote span, source. This is the product's moat.
9. **Score explainer** (1 h). Weight table + math; no backend change.
10. **Client-ready preview** (2–3 h). Copy as email / print; makes the output
    a deliverable, not a screen.
11. **Slot matrix view** (3–4 h). The 12-slot coverage matrix becomes visible;
    replaces the gray wall.
12. **Audit popover** (1 h). Run id, HMAC chain status, "no readable request
    text stored"; removes the toolbar hash and makes the audit a feature.
13. **Per-tab copy** (1 h). One click per output, exactly as the spec asks.
14. **Example labels** (15 min). "Vague one-liner", "Pages + deadline",
    "Hinglish", "Relative date"; aligns the demo with the test set.
15. **Follow-up diff table** (1–2 h). Before/after columns and a still-open
    progress bar; the 56.5% story becomes visual.

---

## Recommended plan

### If you have ~4 hours before submitting

- P0 1, 2, 3, 4, 8, 10 (font/contrast, landing metric, CTA, next-step,
  example labels).
- P0 6/7 in a lightweight form: Missing sidebar rows focus the question;
  "Audit log" opens a modal or is removed.
- P0 5 in the minimal form: a sticky top-level `Review / Brief` switch, or move
  `BriefEditor` above `PointsPanel` on `/app` only.
- Verify: `npm run build`; `pytest -q`; CDP at 1440/1100/950/390; re-run the
  first test and the follow-up; check contrast with the audit script.

### If you have a full day

- Add P1 11–16: verification log, why-this-verdict, score explainer, per-tab
  copy, model status, slot matrix.
- Recomposition of the landing hero (grass behind the dashboard, full product
  frame, no clipped chips).
- Client-ready preview if time remains.

### Round 3

- 3-pane workspace, app/design matrices, Hindi/Hinglish questions, full a11y
  pass, Vitest/axe CI, print/PDF.

---

## Do you need to share the exact doc?

**No — I already have it.** `C:\Users\kirti\Downloads\codeastra\doc-codeastra.md`
is the authoritative spec and I read it for this audit. Pasting it again would
not add information.

What *would* help, in priority order:

1. `scopelens-lexicon-v1.json` (52 terms, v1.0) — the real lexicon; the repo
   currently has a reconstructed `api/lexicon.json`.
2. `scopelens-website-slots-v1.json` (12 slots) — the real slot names,
   definitions, `confirmed_when` rules, ranks. This is required for the
   "why this verdict" drawer and for honest data provenance.
3. `codeastra-briefready-round1-pdf.pdf` — the Round 1 authority on slot names
   and feature wording; useful for the submission PDF and the landing copy.
4. If you have the organiser's Round 2 email or the submission form fields,
   share them; the spec may not capture every field.

If those files are not available, the current reconstructed data is structurally
correct (12 slots / 52 terms), and the audit's UI fixes do not depend on them.

---

## Reproduction

```powershell
# Live app
cd C:\Users\kirti\Downloads\codeastra\frontend
npm run build
npm run start -- -p 3010 -H 127.0.0.1

# API
cd C:\Users\kirti\Downloads\codeastra
.venv\Scripts\python -m uvicorn api.main:app --host 127.0.0.1 --port 8000

# Audit scripts (Chrome on :9222)
node %TEMP%\opencode\cdp-font-audit.mjs
node %TEMP%\opencode\cdp-contrast-audit.mjs
```

Screenshots from this audit:
`%TEMP%\opencode\audit-font-1100.png`,
`audit-font-950.png`, `audit-landing-950.png`.

---

## Acceptance criteria for the fixes

- At 1440, 1280, 1100, 1024, 950, 900, 561, 560, 390: request text ≥16px,
  body ≥14px, labels ≥12px, tags ≥11px; no horizontal overflow; no layout jump
  greater than 20% between adjacent 1px widths.
- Zero WCAG AA contrast failures for visible text at 1440/1100/390 (normal text
  4.5:1, large 3:1).
- Landing: exactly one `/app` link; it lands on a result (`?run=first`) or the
  empty state has a primary "Run the first test"; the hero shows the
  Confirmed/Unclear/Missing columns, not only the score; no chip is covered by
  the grass.
- Landing: no number that is not in the measured test set; the `+18%` is gone
  or explicitly labelled illustrative.
- `/app`: the brief/checklist/questions and at least one copy action are
  reachable without scrolling past the 10 Missing cards; "Next Step" is
  clickable; Missing sidebar rows are clickable; "Audit log" opens an audit
  surface, not the landing footer.
- First test still 13.0%, 1/4, 1/12; follow-up still 56.5%, 0 blockers;
  `npm run build` and `pytest -q` pass.
