# ScopeLens `/app` premium SaaS overhaul — implementation plan (Round 4)

**Status:** writing plan → implementing immediately after (user directive, 7 Dec).
**Deadline guardrail:** submission Tue 8 Dec 10:00 IST. This is a presentation
layer overhaul only. Runtime behavior, API contracts and copy semantics from
the verified R3 build must survive byte-for-byte where judged.

Inputs: `.forge/verification-r3.md` (R3 state, 44 tests), two-axis review
fixes, Emil polish pass, Web Interface Guidelines pass (?view= sync etc.).

---

## 0. Goal and product principles

Make `/app` feel like a finished, premium SaaS workspace a judge can use
with **zero setup**: land → first test already running (`?run=first`) →
understand score → answer questions → export. No login, no onboarding
walls, no dead controls.

Principles (from the design brief):

1. **Instant value.** The primary action (Analyze) is always visible; the
   empty state teaches in one screen instead of showing a blank panel.
2. **One visual system.** Every card, button, chip and input shares tokens:
   spacing rhythm, radius scale, shadow scale, border color, type sizes.
   No one-off paddings.
3. **Icons, not glyphs.** A single inline SVG icon set (lucide-style,
   stroke-based, 24px grid) replaces text symbols (✧, ✓/✗ ad-hoc) and
   emoji-adjacent marks. Icons always carry `aria-hidden` when decorative;
   icon-only buttons keep `aria-label`.
4. **Motion with purpose** (Emil framework): entrances explain structure,
   tab switches are spatial, the score counts up because the number
   *changed*. Framer Motion (`framer-motion`) for layout/presence/spring
   work; CSS transitions stay for hover/press (interruptible, cheap).
   Everything respects `prefers-reduced-motion` (`MotionConfig
   reducedMotion="user"` + existing CSS blocks).
5. **Density like a tool, polish like a product.** 13–15px body text at
   desktop (already floored), generous card padding (20–24px), quiet
   borders, one confident accent (blue) + semantic tints.

## 1. Non-negotiable contracts (regression-checked at the end)

- First test: **13.0%, 1/4 blockers, 1/12 confirmed**, `modern`/`quickly`
  Unclear, 8 questions incl. style at rank 6. Backend untouched.
- Landing: exactly one `/app` link (`/app?run=first`); measured chart only.
- `pytest -q` green; `npm run build` green; no horizontal overflow at
  390px; contrast walker 0 failures at 1440/1100/390 (new colors must use
  existing AA tokens: `--muted #5c5c64`, `--muted-soft #6b6b75`,
  `--green-ink #0f7a3c`, `--amber-ink #9a6400`, `--blue #1b48e8`).
- Deterministic fallback, audit dialog, follow-up merge, `?view=`/`?tab=`
  URL sync, ⌘F search focus, dirty-check `beforeunload` all keep working.
- No new routes, no auth, no new API fields, no model-written brief.

## 2. Design system (tokens in `globals.css`)

Add a token layer under `:root` and migrate app-shell components to it:

- **Spacing rhythm:** 4px base via rem (root = 10px): `--sp-1..sp-6`
  (4/8/12/16/20/24px). Card padding standardizes to 2rem (20px) / 2.4rem
  hero. Component gaps 1.2–1.6rem. No ad-hoc `.7rem` paddings in touched
  components.
- **Radius scale:** cards 1.2rem (12px), inner controls .8rem, pills 999px.
- **Shadows:** `--shadow-card` (0 1px 2px rgba(16,24,64,.05), 0 8px 24px
  rgba(16,24,64,.06)), `--shadow-pop` for dialog/menus. Flat → lifted
  hierarchy: workspace canvas `#f6f7f9` dotted, cards white on shadow.
- **Type:** panel titles 1.7rem/600 sans (tracked), section labels
  1.15rem uppercase muted, hero score 4.8rem tabular. Serif (Newsreader)
  reserved for the landing + empty-state headline only; app chrome sans.
- **Accent usage:** blue = primary action/selection/focus; green = done;
  amber = unclear; red = missing/destructive. Chips get icon + label.
- **Buttons:** primary = ink→blue gradient? **No gradients on buttons**
  (flat ink, blue on hover-state via existing `--navy`), 1.25–1.35rem
  semibold, radius .8rem, min-height 4rem, icon-left 1.6rem. Secondary =
  white + 1px border. Press scale stays CSS `.pressable`.

## 3. Icon system (`frontend/src/components/icons.tsx`)

Hand-authored stroke SVGs (24 viewBox, stroke-width 1.8, round caps),
each `aria-hidden="true"`, sized via `width/height 1em` currentColor:

`Search, Sparkles, ShieldCheck, Check, X, AlertCircle (unclear),
CircleDashed (missing), FileText, ListChecks, MessageCircleQuestion,
Download, Copy, CheckCheck, Undo2, Redo2, ChevronRight, Zap, Gauge,
Layers, Plus, Trash2, ArrowRight, Wand2/Sparkle for AI tag, Lock? no.`

Replace: verify-pill ✧ → Sparkles; pipeline check circles stay CSS;
sidebar slot glyphs ✓/?/✗ → Check/AlertCircle/CircleDashed icons inside
the existing glyph discs (keep color+icon redundancy); AI tag gains
Sparkles icon; export buttons gain Copy/Download icons; empty state
gains a layered icon trio. **No icon font, no emoji in UI chrome.**

## 4. Motion system (Framer Motion)

Install `framer-motion` (pinned). Usage rules: entrances ≤300ms,
ease-out custom curves, transform/opacity only, `MotionConfig
reducedMotion="user"` at the workspace root. Approved uses:

1. **Results view switch** — `AnimatePresence mode="wait"` soft fade/slide
   (opacity + 6px Y, 180ms) between Review and Brief panels; replaces the
   CSS-only swap. URL `?view=` sync unchanged.
2. **Tab pill** — `layoutId="results-tab-pill"` sliding indicator behind
   the active Review/Brief tab (spatial consistency).
3. **Score count-up** — meter number springs from previous value to new
   score (`useSpring` + `useTransform` → `useEffect` render via
   `motion.span`/`animate()`; tabular-nums retained). First mount counts
   0→13.0. Reduced-motion: renders final value (MotionConfig handles).
4. **Point cards stagger** — parent variants, children fade+Y 6px,
   40ms stagger, once per result set (keyed by audit id).
5. **Panel entrances** — keep existing CSS `panelIn` (already staggered);
   do not double-animate. Framer only where CSS transitions can't:
   presence, layout, springs.
6. **Sidebar progress ring** — animated stroke-dashoffset via CSS
   transition (not Framer): replaces/augments the linear progress bar
   with a 44px ring showing confirmed %. Legend stays.

Explicitly **not** animated: keyboard actions, typing, textarea growth,
scrolling (native smooth only), the Analyze button press (CSS already).

## 5. Component-by-component changes

### 5.1 App shell (`AnalyzerWorkspace.tsx`, `globals.css` app sections)
- Header: brand mark tile (white disc + LensLogo), divider, workspace
  title + status pill (Draft/Verified with icon), right cluster:
  audit button (ShieldCheck + "Audit log"), undo/redo icon buttons,
  primary Analyze (Zap icon + label, spinner state while running).
- Canvas: soft dotted background (exists) + cards on `--shadow-card`.
- Left rail (220px): "Overview" nav (Analyzer active state with icon,
  Results anchor), slot progress **ring + count + legend**, slot rows
  with status icon discs (icon+color), blocker chip, search field with
  Search icon and ⌘F kbd (non-breaking space already).
- Composer column: elevated request card — header row (FileText icon +
  "Original request" + Edit/Evidence segmented control), textarea with
  visible focus ring, example chips as suggestion pills (Sparkles icon
  on first), hint line, pipeline strip as 4 step chips with connecting
  line-states (done check fills green; running pulses dot — reduced
  motion safe), character count tabular.
- Right column: score hero card (Gauge icon + "Completeness", big
  count-up number, animated bar, blocker fraction, category chips),
  sticky tab bar with sliding pill, then panels.

### 5.2 `CompletenessMeter.tsx`
Count-up number (§4.3); category mini-stats become icon+label chips;
bar keeps 300ms CSS transform transition (Framer owns the number,
CSS owns the bar — no double animation).

### 5.3 `PointsPanel.tsx`
Group headers gain status icons (Check / AlertCircle / CircleDashed) +
count badges. Cards: status tint retained, AI tag becomes Sparkles icon
+ "AI", blocker chip retained, Missing card CTA "Ask the client" gains
ArrowRight icon; stagger entrance (§4.4); selected card ring retained.
Keyboard: cards remain real `<button>`s.

### 5.4 `BriefEditor.tsx`
Panel header icon (FileText); inner tabs (Brief/Checklist/Questions)
get icons + count badges; section rows get clearer edit affordance
(Edit button with Pencil icon, appears on hover/focus-within, always
visible on touch); Q labels become numbered chips; "Closes:" meta with
Layers icon; remove buttons keep two-click confirm. Padding rhythm
normalized to §2.

### 5.5 `RequestPane.tsx` / `PipelineStrip.tsx` / `Followup.tsx`
Composer header icon; segmented Edit/Evidence icons (PenLine / Quote);
evidence mark keeps `markIn`; pipeline steps get icons (Sparkles extract,
ShieldCheck verify, Layers slot-check, ArrowDownWideNarrow/Gauge rank)
inside state circles; follow-up panel gets MessageCircle icon header and
primary Merge button with icon; diff panel entries keep arrows.

### 5.6 `ExportBar.tsx`, `CompletenessSummary.tsx`, `AuditDialog.tsx`, `SlotSidebar.tsx`
Export buttons: Copy/Download icons + labels; copied state = CheckCheck
icon swap (aria-live already via title change — keep text "Copied").
Summary "Next Step" button gains ArrowRight icon (exists as text arrow;
swap to icon). Audit dialog: ShieldCheck header icon, rows with small
icons; CSS entrance retained. Sidebar: see 5.1 (ring + icons).

### 5.7 Landing (`page.tsx`, `UseCaseCards.tsx`) — minimal touch
Only: hero CTA icon (ArrowRight), section eyebrow icons if trivial.
No layout/copy changes (frozen demo dashboard stays as-is).

### 5.8 Empty states
App empty state becomes a designed welcome card: serif headline
"Paste a vague request. Get a verified brief." + 3 numbered steps with
icons (Paste → Analyze → Answer) + primary "Run the first test" +
secondary "Try an example" (fills example 2). Loading state: spinner +
elapsed seconds + skeleton cards (exists; restyle radius to tokens).

## 6. Files to touch (exact)

- `frontend/package.json` (+ lockfile via `npm install framer-motion`)
- `frontend/src/components/icons.tsx` (new)
- `frontend/src/components/AnalyzerWorkspace.tsx`
- `frontend/src/components/SlotSidebar.tsx`
- `frontend/src/components/RequestPane.tsx`
- `frontend/src/components/PipelineStrip.tsx`
- `frontend/src/components/CompletenessMeter.tsx`
- `frontend/src/components/PointsPanel.tsx`
- `frontend/src/components/BriefEditor.tsx`
- `frontend/src/components/ExportBar.tsx`
- `frontend/src/components/Followup.tsx`
- `frontend/src/components/CompletenessSummary.tsx`
- `frontend/src/components/AuditDialog.tsx`
- `frontend/src/app/page.tsx` (CTA icon only)
- `frontend/src/app/globals.css` (token layer + component restyles)
- `.forge/verification-r3.md` (addendum), `.forge/shots/` (fresh captures)

Backend: **untouched**. Tests: only if a DOM hook changes (none planned);
`pytest -q` + `npm run build` are the gates.

## 7. Acceptance criteria (each checkable)

1. `npm run build` passes; TS strict; bundle delta reported honestly.
2. `pytest -q` → 44 passed (unchanged).
3. CDP at 1440: first test 13.0% / 1-4; tabs switch with sliding pill;
   score counts up (sampled mid-animation ≠ final, or final after 1s);
   `?view=brief` deep link lands on Brief; points stagger visible;
   audit dialog opens/closes; follow-up merge → 56.5%.
4. CDP at 1100 + 390: no horizontal overflow; sidebar collapses to the
   existing horizontal slot strip on ≤1024 (ring hidden there).
5. Contrast walker 1440/1100/390: 0 failures (existing tokens only).
6. Reduced motion: emulate `prefers-reduced-motion` → no count-up travel,
   no stagger movement (opacity only), tab pill snaps.
7. Screenshots saved: app 1440 (review + brief), questions, follow-up,
   dialog, landing, mobile 390.

## 8. Risks and rollback

- **Framer bundle/hydration:** client-only via `"use client"` roots that
  already exist; verify no SSR mismatch (MotionConfig at workspace root).
- **Double animation** (CSS panelIn + Framer): panel wrappers keep CSS;
  Framer animates inner view-switch containers only.
- **`layoutId` pill + URL sync:** pill is keyed read-only; state source
  remains `resultsView` + `?view=`.
- **CSS overhaul regressions:** backups in `%TEMP%\opencode\r4-backup\`
  before edits; per-component commits not available (no git) — verify
  after each component group with build.
- **Deadline:** if Framer integration fights the build, fallback is
  CSS-only motion (tokens/icons/layout still ship). Cut line: §5.7 and
  dialog icons first, never the contracts in §1.

## 9. Implementation order

1. Tokens + icon set + shell/sidebar/composer CSS (§5.1, §2, §3).
2. Framer: MotionConfig, tab pill, view-switch presence, meter count-up,
   points stagger (§4).
3. Component icon/padding pass: meter, points, brief, export, followup,
   summary, dialog (§5.2–5.6), empty/loading states (§5.8).
4. Landing CTA icon (§5.7).
5. Verify (§7), screenshots, verification addendum, final report.
