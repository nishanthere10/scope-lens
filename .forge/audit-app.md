# /app brutal audit — Emil Kowalski lens + measured geometry (BEFORE)

Evidence: CDP geometry at 1440/1280/1024/500 + screenshots before-*.png (2026-12-07).
Scope: /app only. Landing (`/`) is a blast-radius constraint — shared classes scoped under `.app-body`/`.app-left`.

## Measured facts (not opinions)

- Pane-top vs first-panel-top offset at 1440px: **134.5px** (titlebar+tools+kbd-hints stack pushes the pane down; right column starts at top).
- Slot names ellipsis-clipped at 1440 + 1280: **8 of 12** (`Deliverables`, `Pages / Screens`, …) — the BLOCKER label eats the name.
- **8 nested scroll containers** on one screen (app-left, app-right, 3× points-list, ed-body, slot-list, request-pane-body).
- Duplicate score on screen simultaneously: left summary `13.0%` (3.6rem) + right meter `13.0%` (4.4rem), different color/size/alignment.
- Pipeline at ≤560px: **completely absent** (`display:none` landing media query leaks into /app); at 1024px cards are 240px-wide caverns with 2-line squeezed subs.
- Examples row sits **between pane header and textarea** (flex `order` hack); Example 5 + char count clipped off the right edge at 1440 and 500.
- Meter groups: 4 groups in a fixed 5-column grid → permanent empty track on the right (visible at 1440/1024).
- Pane title x=205 vs textarea x=206 — three different horizontal insets (1.4 / 1.5 / 1.4rem) inside one card.
- Editor tabs x=727 vs panel-head x=709 — tab rule inset 18px from panel edges; points-grid rule is full-bleed. Two rule systems.
- Undo history: `pushEdit` fires **per keystroke** (BriefEditor onChange → AnalyzerWorkspace) against a 30-entry cap — typing one sentence destroys undo (`useAnalyzer.ts:109`, `AnalyzerWorkspace.tsx:332`).
- Duplicate controls: "Load example" text button + layers icon button (same action), fake breadcrumb spans (non-links), decorative `←` span that looks clickable.

## Emil review table

| Before | After | Why |
| --- | --- | --- |
| Titlebar + tools + kbd-hints stacked in left column (134.5px offset vs results) | One toolbar row spanning the workarea (title/tag left, undo/zoom/Load/Analyze right); pane top == panel top | Alignment is the layout; three micro-bars break the grid and push the primary surface down |
| Fake crumbs `Projects / Client Requests` (spans, no links) + fake back `←` | Real doc title `New request` + VERIFIED/DRAFT tag; delete crumbs/back | Controls that look clickable but aren't = broken promises |
| Two icon buttons duplicating Load example + Audit (sidebar already links Audit) | Delete both; text buttons + sidebar nav only | One action, one control |
| `.slot-name` nowrap+ellipsis, BLOCKER squeezed beside it (8/12 clipped) | Allow 2-line wrap, blocker stays right; widen sidebar 17.5→18rem | A clipped label is missing information, not style |
| Nav-link text x ≠ slot-name text x (~3px drift) | Shared icon column: fixed 1.65rem dot/icon cell, same padding/gap on both row types | Invisible misalignment compounds into "cheap" feeling |
| `.pressable:disabled { opacity:.45 }` fades every pending slot + every Missing card | `:disabled` opacity scoped away in /app sidebar; Missing cards become non-button `<div>`s | Disabled styling means "unavailable", not " informational grey" |
| Examples wedged mid-card via flex `order:1/2`, char count scrolled off-edge | DOM order head→body→foot; count pinned `flex:none` outside the scrollable chip rail | Order hacks break reading/tab order and hide the counter |
| Example chips relabel to `…` while analyzing (width jitter) | Stable labels; chips disabled while analyzing | Labels must not change size mid-interaction |
| 4 chunky pipeline cards, subs wrap to 2 lines, dashed line floats between cards | One slim stepper bar: segment = dot+name+sub (sub ellipsis), connector flexes between segments | Status is read at a glance, tens of times/day — quiet beats chunky |
| Pipeline `display:none` ≤560px (landing leak) | Scoped `.app-left .pipeline` override: compact bar, sub hidden ≤560 | Phone users still deserve pipeline state |
| Score rendered twice (props-score + meter-score), bars duplicated | `/app` compact summary (blockers line + next step + type); meter is the only score | One number, one place, one alignment |
| Meter groups fixed `repeat(5,1fr)` with 4 groups → dead track | `repeat(auto-fit,minmax(10rem,1fr))` | Grid must fit content count, not a hardcoded 5 |
| `transition: width 600ms` (meter) / `500ms` (props bars) — layout animation, >300ms | `transform: scaleX()` origin-left, 300ms `var(--ease-out)` | Only transform/opacity; UI motion stays ≤300ms |
| Hover rules ungated on touch (side-link, slot-row, icon-btn, ed-tab, add-btn, …) | All /app hovers inside `@media (hover:hover) and (pointer:fine)` | Tap must not fire hover states |
| Per-component `transition` overrides kill `.pressable` transform (slot-row snaps, point-card differs) | Every pressable's transition lists `transform 160ms var(--ease-out)` explicitly | Press feedback must feel identical everywhere (cohesion) |
| `:focus-visible` outline clipped inside `overflow:hidden` pills (undo/zoom) | Inset ring (`outline-offset:-2px`) inside pills | A focus ring nobody can see is no focus ring |
| Skip-link animates `top` (layout) | `transform: translateY(-110%) → 0` | Animate transform only |
| Results panels pop in all at once | `panelIn 220ms ease-out`, translateY(6px), 40ms stagger ×3 | Occasional/first-time reveals earn a small entrance; never block interaction |
| `scrollIntoView({behavior:"smooth"})` on every highlight (incl. keyboard paths, +300ms focus delay) | `block:"nearest"`, reduced-motion aware, focus immediate via rAF | Never animate keyboard-initiated actions; focus delay feels broken |
| 54 inline styles in /app components (hex repeated, insets disagree) | Classes in globals.css; one inset scale per surface | Inline styles are un-auditable alignment debt |
| `pushEdit` per keystroke vs 30-entry history | Coalesce pushes within 1200ms in `useAnalyzer.pushEdit` | Undo must survive typing a sentence |
| Delete confirm swaps icon→"Sure?" and shifts row (button resizes) | Fixed 3.4rem-min delete box; text fits inside | Controls must not move when their state changes |
| `ed-tabs` inline 1.8rem margins (inset rule) + no arrow-key nav (RequestPane has it) | Full-bleed tab rule aligned to panel edge; roving arrow/Home/End keys + tabpanel wiring | Same widget, same behavior, everywhere |
| Export buttons resize on "Copied ✓" swap | Equal `min-width` pills | Fixed geometry, animated nothing |
| Nested scroll ×8 (points-list max-height, ed-body max-height inside app-right) | Points lists unnest (right column is the scroller); ed-body keeps cap only if needed | One scroll direction per surface; wheel must not get trapped |

## Priority order

1. Toolbar merge + pane/panel top alignment (134.5px) — the visible one.
2. RequestPane DOM order + pinned char count + unified inset.
3. Sidebar wrap + alignment cells + disabled-opacity removal; delete duplicate brand row.
4. Pipeline slim bar (scoped) + mobile un-hide.
5. Score dedupe (compact variant) + meter groups auto-fit + scaleX motion.
6. Points unnests + Missing-as-div + count pill right-align.
7. Editor tabs full-bleed/keyboard, delete-box fixed size, history coalescing.
8. Motion cohesion: hover gating, transition audit, focus-inset rings, panel entrance, skip-link transform.
9. Inline-style sweep into classes (RequestPane, Workspace banners/empty state, Points, Editor, Export).

## Out of scope

- Landing page restyle (shared-class changes scoped to `.app-body`/`.app-left`; landing verified unchanged by screenshot).
- Backend/API changes; brief-section stable ids (index keys remain — listed in plan Later).
- New features beyond alignment/interaction repair.
