# Round 5 — /app alignment & interaction pass (7 Dec 2026)

**Flow**: plan → build → (verify deferred at the user's request) → polish.
**Input**: Agentation page-feedback annotations on `/app` (viewport 1536×702), plus
the earlier round's eight annotations (request pane, navbar, pipeline, lexicon,
results sub-route).
**Design source**: `DESIGN.md` is the single source of truth for CSS — every new
value is a `rem`, every colour/radius/easing comes from a token, hover is gated
behind `@media (hover: hover) and (pointer: fine)`, radii stay pill/circle/`--r-bar`.

---

## Measured problems (CDP, 1536×702, `?run=first`)

| # | Symptom the user reported | Measurement |
|---|---|---|
| M1 | left column "misaligned" | `.app-left` scrollTop **549.6** (max) → `.app-pane-wrap` at `y=-410`: the request pane is scrolled out of view after the analysis lands |
| M2 | results panel "misaligned" | `.results-fade` at `y=-121` → the completeness score (13.0%) sits above the fold |
| M3 | Extracted points "misaligned" | `.points-grid` padding **0px**, x=765.5 = panel x=764.7, while `.panel-head` padding-left = 19.19px → the grid is flush with the card edge, the head is inset |
| M4 | two gutters in one card | head inset 19.19px vs `.points-list` inset 12.79px |
| M5 | no shared card system | `.app-summary` radius **0px** / shadow **none**; `.lex-panel` radius **0px** / shadow **none**; `.request-pane` / `.pipeline` / `.followup-panel` have radius + shadow |
| M6 | sidebar misaligned | `.dash-side` is **187px inside an 192px grid column** → a 5px gutter; nav links 158px vs slot rows 152.4px |
| M7 | slot rows misaligned | BLOCKER badge stacks under the name → row heights 48.5px vs 66px |
| M8 | slot glyph overflows its box | `.slot-ic` 17.6px vs `.slot-glyph` 18.1px |
| M9 | progress label wraps badly | `.progress-ring-text` 80.5px wide → "slots confirmed · 8%" breaks over 3 lines |
| M10 | padding scale drifts | 13.9 / 15.99 / 17.06 / 19.19px across request body / pipeline / lex / panel body |

M1 and M2 share one cause: the browser scroll-anchors to the cards that are
inserted when a response lands, so both columns jump down.

---

## Decisions

1. **One card system.** Every `/app` surface (request pane, pipeline, summary,
   lexicon, follow-up, result panels) is `background #fff`, `border 1px solid
   var(--line)`, `border-radius var(--r-bar)`, `box-shadow var(--shadow-card)`.
2. **One gutter.** `--gutter: 2rem` for every card inset, `--gutter-sm: 1.6rem`
   for insets *inside* a card. The Extracted-points grid becomes a bordered,
   rounded group inset by `--gutter`, so it lines up with the card head.
3. **No scroll anchoring.** `overflow-anchor: none` on the two scroll columns +
   an explicit `resetColumns()` on every new response → the request pane and
   the score are the first things in view after an analysis.
4. **Icons, not glyphs.** `←` → `ArrowLeftIcon`; the sidebar nav uses
   `ScanTextIcon` / `PanelIcon`; the pipeline stages use `SparklesIcon`,
   `QuoteIcon`, `LayersIcon`, `ListChecksIcon`; the lexicon / follow-up /
   summary titles get a leading icon; `CopyIcon` on "Copy quotes".
5. **Interactivity.** Hover lift (`translateY(-2px)`) + `--shadow-card` on
   cards, 2px slide on sidebar rows and nav items, an accent bar on the active
   nav item, `:focus-visible` rings on every new interactive surface. All
   hover rules are gated behind `(hover: hover) and (pointer: fine)`; only
   transform/opacity/colour/border move.
6. **Results as a sub-route — and the gotcha.** The sidebar "Results" item
   switches the results detail panel *in place* and syncs the URL
   (`/app?view=review`). It is deliberately **not** a hard navigation: the
   analysis lives in React memory, so a real page transition would drop it and
   the judge would have to analyse twice. `/app/results` exists as a
   bookmarkable entry point and 307-redirects to `/app?view=review`
   (`frontend/next.config.js`).
7. **Sidebar fills its column** (`width: auto`), the progress label no longer
   wraps ("slots confirmed" + a separate `8%` chip), the BLOCKER badge sits
   inline with the slot name, and the glyph box matches its icon box.

---

## Files touched

- `frontend/src/app/globals.css` — Round 5 block (tokens, card system, gutters,
  hover/focus, responsive overrides at the end of the block).
- `frontend/src/components/icons.tsx` — `ArrowLeftIcon`, `ScanTextIcon`,
  `PanelIcon`, `TargetIcon`, `FlagIcon`, `ChevronDownIcon`.
- `frontend/src/components/AnalyzerWorkspace.tsx` — navbar icon, tab icons,
  `leftRef`, `resetColumns()`, `section` state, `navigate()`.
- `frontend/src/components/SlotSidebar.tsx` — nav icons + active state,
  `section` / `onNavigate` props, progress block, slot rows.
- `frontend/src/components/CompletenessSummary.tsx` — blue icon chip, labelled
  next-step / request-type rows, CTA icons.
- `frontend/src/components/PipelineStrip.tsx` — per-stage icons.
- `frontend/src/components/LexiconPanel.tsx` — title icon.
- `frontend/src/components/Followup.tsx` — title icon, follow-up CTA icons.
- `frontend/src/components/PointsPanel.tsx` — copy-quotes icon.
- `frontend/next.config.js` — `/app/results` → `/app?view=review` (307).

## Out of scope

Backend, scoring, the `/analyse` contract, the landing page, the model choice.
Verification (build / CDP / contrast) is deferred until the user asks for it.
