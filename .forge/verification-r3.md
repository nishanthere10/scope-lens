# Round 3 UI correction — verification (7 Dec 2026)

Plan: `.forge/plan-r3-ui.md` (Phases A, B, C0–C6 implemented; B3 grass/marquee
deferred — see below). Backups in `%TEMP%\opencode\r3-backup\` (pre-edit copies).
No git commands run; all changes are in the working tree.

## Automated

| Check | Command | Result |
|---|---|---|
| Backend tests | `.venv\Scripts\python -m pytest -q` | **38 passed** (36 + 2 new style-question tests) |
| Frontend build | `cd frontend; npm run build` | **Compiled successfully**; `/` + `/app` static; TS strict |
| API health | `GET :8000/health` | `ok` |
| Frontend | `GET :3010/app` | `200` |

## Phase A — type scale + contrast (CDP measured)

Root font size is `10px` at 1440/1280/1200/1100/1025/1024/950/901/900/768/561/560/390
(clamp floor; no 1px-viewport jump >20%). At 1100 (previously collapsed):
request textarea 16.5px, point quote 14px, tags 11px, panel sub 13.5px.
No horizontal document overflow at any width (`scrollWidth == clientWidth`).

Contrast walker (visible leaf text, WCAG AA thresholds) at 1440/1100/390:
**0 failures, 0 texts under 11px** (was 20 / 19 / 13 failures).
Fixes that got there: `--muted #5c5c64`, `--muted-soft #6b6b75`, `--green-ink
#0f7a3c`, `--amber-ink #9a6400` tokens replacing `#8f8f98/#a3a3ab/#17994a/#c98a12` neutrals;
violet `#8b5cf6` → blue; draft-tag/pipe-sub bumped to 11px; active tab count
badge given a solid background.

## Phase B — landing honesty

- Hero CTA is the only `/app` link: `/app?run=first` (auto-runs the spec test).
- Chart card now shows the measured run only: `13.0% → 56.5%`, label
  "Measured on the Round 2 test set · 4 answers". `+18%` gone from the page
  and the bundle source (grep clean). Hover pill reads "N of 12 slots covered".
- Deferred (B3, P1): hero height still steps up at the 900px breakpoint
  (1063px → 1317px, h1 unchanged at 65px) and the marquee mask still fades
  edge chips. Neither affects the judge's laptop-width first screen.

## Phase C0 — style question (Round 1 doc, worked example Q5)

`assemble_questions(slots, lexicon_flags)` adds one style question from the
first style-category lexicon flag (`slot_id="style"`, sort key 6.5 — after
content_owner/assets, before budget), caps at 8, renumbers ranks 1..N.
First test now asks: pages → features → deadline → content_owner → assets →
**style** (“What do you mean by "modern"? Which look/style is meant — can you
share a reference?”) → budget → acceptance. Covered by
`test_style_question_is_added_after_content_before_budget` and
`test_first_test_includes_the_style_question`.

## Phase C1–C6 — app workspace (CDP verified at 1440)

- **C1** Sticky `Review 12 | Brief & export 4/4/8` tab switch under the meter;
  brief is one click away (was three screens down). Real tablist semantics.
- **C2** "Next Step" is now a blue **Answer this question →** button that
  switches to the brief and focuses Q1.
- **C3** Sidebar: `1/12 confirmed` progress rail + legend; status glyphs
  ✓ / ? / ✗ (not colour-only); dead "How it works"/"Audit log" links removed;
  Missing rows now jump to their question instead of being disabled.
- **C4** Example chips carry human labels (Vague one-liner, Pages + deadline,
  App request, Hinglish, Relative date); full text stays in title/aria-label.
- **C5** Toolbar decluttered: health dot, A−/A+ zoom, "Load example" removed.
  The 8-char hash is now an **Audit logged** button opening a native dialog
  (full audit id, HMAC-SHA256 append-only chain, "Readable request text is
  not stored", model disclosure). Title follows state: New request → Scope
  review → Request + follow-up.
- **C6** Evidence discoverability: button title + visible hint ("Select a
  point on the right to see its quote in context."); evidence note shows the
  character span (`Quote: "website" — Span 15–22`), mark verified in the DOM.

Extra mobile fix found during verification: at 390px the app header overflowed
by 23px (brand + back link + verify pill). The back link is now hidden ≤560px
(brand already links home) and the pill is tightened; `scrollWidth == 390`.

## Contracts re-verified live

First test ×3 via API (`Build a modern website quickly.`): every run
**13.0%, 1/4 blockers, confirmed=[deliverables]**, Unclear = {quickly, modern},
8 questions incl. style. No model variance observed.

Follow-up merge in the browser (pages/deadline/budget/features answers):
**56.5%, 4/4 blockers**, diff panel "4 slots changed · +4 confirmed · 0
blockers still open", title flips to "Request + follow-up". AI provenance:
3 points with `source=model` (deliverables/features/deadline) render blue
**AI** tags; deterministic fallback unchanged (tests run keyless).

## Screenshots (`.forge/shots/`)

`r3-app-1440.png` (review + sidebar progress), `r3-questions-1440.png`
(style Q6 in place), `r3-followup-1440.png`, `r3-audit-1440.png` (dialog),
`r3-landing-1440.png`, `r3-app-390b.png` (mobile, no overflow).

## Post-review fix pass (two-axis review fixes, same day)

Review findings addressed; test count 38 → **44 passed**, build clean,
first test still 13.0% / 8 questions incl. style (browser-verified).

- **Tracked env:** `git rm --cached frontend/.env.local` (file kept on disk;
  `.gitignore` already covered it; contained only a localhost URL).
- **Audit secret:** hardcoded dev fallback replaced with an ephemeral
  per-process secret (`secrets.token_bytes`); production still requires
  `SCOPELENS_HMAC_SECRET`.
- **Audit retention:** legacy `request_text` table is now **dropped**, not
  renamed aside (regression test added).
- **Rank crash:** `rank_node` falls back to the registry matrix when
  slot-check state is missing, and `/analyse` recomputes completeness
  instead of KeyError → 500 (unit test: `rank_node({})`).
- **Failed-point retry:** Verify now retries failed points exactly once with
  the drop reason via `extract.retry_failed_points`; second failures drop
  (2 new tests: corrected quote survives, double failure drops).
- **Brief assembly (spec-literal):** Unclear slots render
  `- Name - To be confirmed` with no quote (quotes stay in the points
  panel); open checklist blockers render `Name: To be confirmed`.
- **Question padding:** below five open slots, padding now asks
  confirmation questions about settled slots ("Anything to add about
  features? (currently: ...)") instead of re-asking decided items.
- **Disclosure/evidence:** README + SUBMISSION now state the authentic
  Round 1 lexicon/slots files were unavailable and the shipped data is a
  reconstruction; SUBMISSION evidence adds hand-checked accuracy (12/12 on
  the spec case, asserted in tests) and measured analysis latency
  (0.6–5.3s, median 3.9s over 5 local runs).
- **Smells fixed:** shared `word_pattern` (extract/lexicon), shared
  `LensLogo`, shared `lib/browser.ts` helpers (clamp/rootPx/reduced-motion),
  `PointSource` enum replacing `source: str` (mirrored TS literal union),
  unused `assemble_brief(points=...)` parameter removed, `a` →
  `analyzer` rename in the workspace.
- **Accepted, unchanged (documented):** gpt-oss-120b substitution (Llama 3.3
  70B decommissioned by Groq), `/` + `/app` split, slot ranks
  (scope→deadline→content ordering is deliberate), refreshed dependency
  pins (frameworks unchanged), Copy-quotes button and `?text=` deep link
  (kept as judge aids). Component-splitting refactors deferred (deadline).

## UI polish pass (Emil design-eng lens, same day)

CSS-only motion/interaction hardening on top of the verified build; build
clean, CDP smoke re-passed (13.0%, dialog opens, 390 no overflow).
Screenshots refreshed in `.forge/shots/`.

- All remaining ungated `:hover` rules wrapped in
  `@media (hover: hover) and (pointer: fine)` — no sticky hover states on
  touch (transform hovers in fin-step/point-card were already gated).
- Audit dialog: `@starting-style` entrance (opacity + `scale(.97)`
  `translateY(6px)`, 200ms ease-out; modal stays center-origin) with
  backdrop fade; transitions removed under reduced-motion.
- Results Review/Brief tabs: added 180ms background/color/border
  transitions (previously instant swap under the panel animation).
- Landing demo entrance softened: `dashIn` travel 8rem→3rem, 1s→0.7s.
- Loading spinner 0.7s→0.55s linear (faster spin reads as faster load).
- Evidence highlight: subtle 220ms `markIn` fade on the quoted span;
  disabled (with the flow-line pulse) under `prefers-reduced-motion`.
- Already-correct patterns left untouched: no `transition: all`, no
  `ease-in`, specific-property transitions with custom ease-out curves,
  `.pressable` scale(0.97) press feedback, staggered panel entrances,
  global `:focus-visible` ring.

## Round 4 premium SaaS pass + guidelines fixes (same day)

Plan: `.forge/plan-r4-premium-ui.md`. Guidelines fixes landed first
(`.fm-input:focus-visible`, checklist checkbox label hit-target,
dialog `overscroll-behavior: contain`, safe-area header padding,
⌘F non-breaking space, `?view=` URL sync for Review/Brief).
Then the premium overhaul:

- **Icons** (`components/icons.tsx`, 26 stroke SVGs): verify pill,
  audit button, undo/redo, Analyze (Zap), sidebar status discs +
  search + legend, composer/evidence tabs, meter gauge, points
  group/AI tags, brief tabs + edit pencil, export copy/download,
  follow-up, next-step arrow, audit dialog shield. Text glyphs
  (✓/✗/✧/→) replaced by icons everywhere in app chrome.
- **Framer Motion** (`framer-motion@^12.43.0`, `MotionConfig
  reducedMotion="user"`): sliding tab pill (`layoutId`), Review↔Brief
  `AnimatePresence` crossfade, score spring count-up, point-card
  opacity stagger. `/app` First Load 103→149kB (honest cost).
- **Design tokens**: `--shadow-card/--shadow-pop/--line/--canvas`;
  panels/cards get radius + layered shadow, segmented tab track,
  sidebar progress **ring** replacing the thin bar.
- **Empty state** redesigned: serif headline, 3 icon steps, dual CTAs
  (Run the first test / Try a detailed example).
- **Pipeline strip responsive fix**: connectors pinned fixed-width
  (were `flex:1` starving cards), cards shrink with ellipsis, 2×2
  wrap ≤1200px, shortened labels (Extract/Groq, Verify/Quotes,
  Slots/12 slots, Rank/Questions) so 1440px fits fully.

Verified: build clean; `pytest -q` 44 passed; first test 13.0%
(`?run=first&view=brief` deep link lands on Brief, URL preserved);
tab switch syncs `?view=`; follow-up merge flips answered slots
(56.5% in the reference run; model variance observed 43.5–56.5%
across runs — backend untouched); contrast walker 0 failures at
1440/1100/390; no horizontal overflow at 390 (also fixed a pre-existing
pipeline clip at 1100px). Screenshots: `.forge/shots/r4-*.png`.

## Still open (not code — needs the user)

1. **Deploy**: no public URLs yet (Render API + Vercel frontend); submit
   `/app?run=first` as the live-product link once deployed.
2. **Fresh public `scopelens` repo** + commit (assistant does not run git).
3. **6-page PDF** for Round 2 submission.
4. **Authentic `scopelens-lexicon-v1.json` / `scopelens-website-slots-v1.json`**
   still unavailable; reconstructed `api/lexicon.json` / `api/slots.json` in use.
5. Check `frontend/.env.local` is not tracked before shipping.
6. Model disclosure (gpt-oss-120b, since Groq dropped Llama 3.3 70B) is in
   README/SUBMISSION and the audit dialog — keep it.
