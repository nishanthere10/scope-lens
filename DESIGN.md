# DESIGN.md — Flowmead Landing Page Design System

> Single source of truth for all CSS written on this project. If a value isn't here, derive it from the closest token. Never invent a new colour, radius, easing or font.

---

## 0. Golden rules (read first)

1. **Everything is in `rem`.** `1rem = 10px` at a 1440px viewport. No `px` for layout, type, spacing or radii. Only `px` allowed: hairlines (`1px` borders) and media-query breakpoints.
2. **Root font-size scales with the viewport**, so the whole layout scales as one piece. Never use `vw` on individual elements.
3. **Square corners by default.** Only pills (`999px`) and circles (`50%`) are rounded. Exceptions: dashboard floating bars use the small radius token (see §5).
4. **Two fonts only.** Newsreader (h1, h2 only) and Geist (everything else).
5. **No libraries, no frameworks.** Vanilla JS, one small WebGL shader.
6. **No real brands.** Every customer logo is invented.
7. **Only animate `transform` and `opacity`** (plus `stroke-dashoffset` on connectors). Never animate layout properties.
8. **Honour `prefers-reduced-motion`.** Disable entrance animations, marquee, tilt, dash-march and grass animation; show the still frame only.
9. **Placeholder links do nothing** (`href="#"` + `preventDefault`).
10. **No horizontal scroll at any width.** `overflow-x: clip` on `body`.

---

## 1. Root & scaling

```css
html { font-size: min(calc(100vw / 144), 11.5px); }

@media (max-width: 900px) { html { font-size: min(calc(100vw / 80), 10px); } }
@media (max-width: 560px) { html { font-size: calc(100vw / 46); } }

body {
  margin: 0;
  font-family: var(--font-sans);
  color: var(--ink);
  background: var(--white);
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after { box-sizing: border-box; }
```

Design reference width: **1440px**. Write every dimension as if the screen were 1440px wide and `1rem = 10px`.

---

## 2. Design tokens

Declare once on `:root`. Agents must reference these variables, never hard-code hex values.

```css
:root {
  /* Brand colours */
  --blue:        #1B48E8;   /* hero background */
  --blue-end:    #2A5BF0;   /* hero gradient, very bottom */
  --navy:        #12319E;   /* use-case cards */
  --ink:         #0B0B0F;   /* text, black buttons */
  --white:       #FFFFFF;

  /* Accents */
  --violet:      #8B5CF6;   /* "Get AI Insight" pill */
  --orange:      #E8853A;   /* workflow connectors */
  --green:       #22C55E;   /* saved / published / conversion % (pick one green; keep it consistent) */
  --red:         #EF4444;   /* "Stop and notify HR" icon disc */
  --cream:       #F5EBD0;   /* chart dot in Sales card */

  /* Neutrals (dashboard) */
  --canvas:      #EFEFF1;   /* dashboard work area */
  --sidebar-bg:  #F7F7F8;   /* off-white sidebar */
  --hairline:    rgba(11, 11, 15, .08);
  --muted:       rgba(11, 11, 15, .55);
  --tag-grey:    #ECECEF;
  --lilac:       #EDE7FF;   /* trigger header strip */
  --lilac-text:  #6D4AD8;   /* trigger header text */

  /* White alphas on blue/navy */
  --w-86: rgba(255,255,255,.86);  /* hero subcopy */
  --w-30: rgba(255,255,255,.30);  /* badge outline */
  --w-28: rgba(255,255,255,.28);  /* Login outline, card arcs/outlines */

  /* Typography */
  --font-serif: "Newsreader", Georgia, serif;
  --font-sans:  "Geist", system-ui, -apple-system, "Segoe UI", sans-serif;

  /* Radii */
  --r-pill: 999px;
  --r-circle: 50%;
  --r-bar: 1.2rem;     /* dashboard floating bars/cards ONLY */
  --r-none: 0;         /* default for everything else */

  /* Easing & durations */
  --ease-out: cubic-bezier(.2, .7, .2, 1);
  --t-enter: .8s;
  --t-hover: .25s;

  /* Layout */
  --nav-h: 6.6rem;
  --hero-h: 96.8rem;
  --dash-w: 98rem;
  --dash-h: 46rem;
  --dash-top: 49.2rem;
  --sidebar-w: 17.5rem;
  --topbar-h: 4.9rem;
  --rail-w: 18rem;          /* dashboard right panel */
  --card-h: 44.6rem;
  --grid-gap: 2.1rem;
}
```

> Greens, reds, cream, lilac and neutral greys were not hard-specified in the source brief; the values above are the canonical choices. Do not substitute others.

---

## 3. Typography

| Role | Font | Weight | Size | Line-height | Letter-spacing | Colour |
|---|---|---|---|---|---|---|
| h1 (hero) | Newsreader | 300 | 6.5rem | .99 | −.05em | white |
| h2 (section) | Newsreader | 300 | 5.4rem | .98 | −.05em | ink |
| Section paragraph | Geist | 400 | 2.15rem | 1.3 | normal | ink |
| Hero subcopy | Geist | 400 | 1.42rem | 1.4 | normal | `--w-86` |
| Logo wordmark (nav) | Geist | 500 | 1.9rem | 1 | −.01em | white |
| Nav links | Geist | 500 | 1.12rem | 1 | .04em, uppercase | white |
| Badge text | Geist | 500 | 1.08rem | 1 | .04em, uppercase | white |
| Card title (use cases) | Geist | 500 | 2.5rem | 1.1 | −.01em | white |
| Card text | Geist | 400 | 1.65rem | 1.4 | normal | white @ ~80% |
| Customer wordmarks | Geist | 600 | 2.2rem | 1 | −.02em | white |
| Dashboard UI text | Geist | 400/500/600 | 1.1–1.4rem | 1.3 | normal | ink / `--muted` |

Rules:
- Newsreader is **only** for `h1` and `h2`. Always weight 300, tracking −.05em.
- Load fonts via the single Google Fonts stylesheet with `display=swap`:
  `Geist:wght@400;500;600` and `Newsreader:opsz,wght@6..72,300;6..72,400`.
- Set `font-optical-sizing: auto` on headings.
- Responsive overrides: h1 → **4.6rem** at ≤560px; h2 → **4.2rem** at ≤560px.

---

## 4. Layout, spacing & layering

### Spacing scale (rem)
`0.4 · 0.8 · 1.2 · 1.4 · 1.6 · 2 · 2.1 · 2.7 · 3.2 · 4 · 4.4 · 5 · 9.3`

Use only values from this list or the explicit numbers in this document.

### Page structure
```
<header class="hero">        96.8rem tall, overflow hidden, blue gradient
  nav, copy, dashboard, grass canvas, logo marquee
<section class="usecases">   white; padding 9.3rem 4.4rem 9rem
  tag, header row, card grid
```

### Hero z-index stack (bottom → top)
| z | Layer |
|---|---|
| 0 | Hero background gradient (`--blue` → `--blue-end` at the very bottom) |
| 1 | Dashboard panel (behind hills) |
| 2 | Grass canvas (`pointer-events: none`) |
| 3 | Hero copy |
| 4 | Customer logo marquee (on top of grass) |
| 5 | Navbar |

---

## 5. Components

### 5.1 Navbar
- Height `--nav-h` (6.6rem), horizontal padding **1.4rem**, flex, `align-items: center`.
- Logo: **3.2rem** white disc (`--r-circle`) with a blue upward arrow-leaf SVG inside; then "Flowmead" (1.9rem / 500), gap 1rem.
- Links begin **8.6rem** to the right of the wordmark, uppercase, 1.12rem, **2.7rem** apart.
- Far right (`margin-left: auto`): "Login" and "Get Started".
- **Login**: 4.2rem tall, `1px solid var(--w-28)`, transparent, white text, pill.
- **Get Started**: 4.2rem tall, white bg, ink text, pill.
- ≤900px: hide links. ≤560px: hide Login.

### 5.2 Hero copy (centred, starts **5rem** below nav)
Order: badge → h1 → subcopy → buttons. Entrance: each block starts `translateY(2rem); opacity: 0` and animates to rest over `.8s var(--ease-out)`, staggered **0.07s** apart.

- **Badge**: 3.1rem tall pill, `1px solid var(--w-30)`, padding-left .4rem; contains a **2.3rem** white disc with a blue stacked-layers icon, then text "99.9% WORKFLOW RELIABILITY" (1.08rem).
- **h1**: two lines, "Automation that / adapts to every team".
- **Primary button** "Explore Use Cases": 4rem tall, `--ink` bg, white text, pill, padding 0 2.4rem.
- **Text link** "▷ Take a product tour": white, 1.4rem, no underline until hover.
- ≤560px: buttons stack vertically.

### 5.3 Buttons (global)
| Variant | Height | Background | Text | Border |
|---|---|---|---|---|
| Primary (black) | 4rem | `--ink` | white | none |
| Light | 4.2rem | white | ink | none |
| Outline-on-blue | 4.2rem | transparent | white | `1px solid var(--w-28)` |
| Dashboard outline pill | 3.2rem | white | ink | `1px solid var(--hairline)` |
| Dashboard black pill | 3.2rem | `--ink` | white | none |

All buttons: pill radius, Geist 500, `transition: transform var(--t-hover), opacity var(--t-hover)`; hover = `translateY(-.1rem)`; active = `scale(.98)`. Always include a `:focus-visible` ring (`2px solid #fff`, offset `2px` on dark; `--blue` on light).

### 5.4 Dashboard panel
- White, **98rem × 46rem**, centred (`left: 50%` + `translateX(-50%)`), `top: 49.2rem` from hero top.
- Parent wrapper: `perspective: 160rem`.
- Shadow: `0 4rem 10rem -2rem rgba(10, 30, 120, .45)` (soft, deep-blue).
- Load animation: from `translateY(8rem); opacity: 0` to rest.
- Tilt (JS-driven): up to **±4.5°** `rotateY`, **±4°** `rotateX`, eased at **8% per frame**, with a slight upward lift as the cursor rises. Use `transform-style: preserve-3d` and `will-change: transform`.

**Regions**
| Region | Spec |
|---|---|
| Sidebar | width `--sidebar-w`, bg `--sidebar-bg`, `border-right: 1px solid var(--hairline)`. Contains wordmark + collapse icon, pill search "Search… ⌘ F", label "OVERVIEW" (1rem, uppercase, `--muted`), links Home / Workflow (active: grey fill `--tag-grey`) / Credentials / Templates, each with a line icon (1.6rem, 1.5px stroke). |
| Top bar | height `--topbar-h`, white. Left: breadcrumbs "Projects / HR Management / **All Workflows**" (muted, last item ink 600). Right: two round outlined icon buttons (chat, bell, 3.2rem), pill "Get AI Insight ✧" in `--violet` w/ white text, round avatar. |
| Work area | bg `--canvas` with a **1.9rem** dot grid: `background-image: radial-gradient(rgba(11,11,15,.14) .1rem, transparent .1rem); background-size: 1.9rem 1.9rem;` |
| Floating bars | white, `--r-bar` radius, shadow `0 .2rem 1.2rem rgba(11,11,15,.08)`. |

**Floating bars**
- *Title bar*: "← Employee Onboarding", grey "DRAFT" tag (`--tag-grey`, 1rem uppercase), right side: green "⟳ Saved just now", three overlapping avatars (overlap −.8rem, white 2px ring), divider, "Save Draft" (outline pill), "Publish" (black pill), "⋮".
- *Undo/redo pill*: far left of canvas.
- *Zoom pill*: "− 80% +", toward the right.
- *Hint*: "✥ Drag the steps" — fades out after the first drag.
- *Right panel* (`--rail-w`, ≤900px: removed): orange disc icon, "Validate", "×"; field "Validate employee data ✎"; "Next Step"; field "Notify people team ⌄".

### 5.5 Workflow steps & connectors
- **Trigger card**: white, `--r-bar`, lilac header strip (`--lilac`, text `--lilac-text`) "Trigger ⋮", body "New employee record created".
- **Stop pill**: "Stop and notify HR", red disc icon (`--red`), pill radius.
- **Validate card**: header "Validate ⋮", body "Validate employee data".
- **Connectors**: SVG `<path>`, `stroke: var(--orange)`, `stroke-width: .2rem`, `stroke-dasharray: .8rem .6rem`, `fill: none`, smooth horizontal S-curves (cubic Bézier with control points offset horizontally by 50% of dx) from the Trigger's **right edge** to the **left edge** of each other step. Dashes march continuously:
  ```css
  @keyframes march { to { stroke-dashoffset: -1.4rem; } }
  .connector { animation: march 1s linear infinite; }
  ```
- **Dragging**: pointer events with `setPointerCapture`; clamp to canvas bounds; while held add `box-shadow: 0 0 0 .2rem var(--blue), 0 1.6rem 3.2rem rgba(10,30,120,.25)` and `cursor: grabbing`; connectors redraw each `pointermove`. Resting cursor: `grab`. On drop: status text → "Saving…" then "Saved just now".
- **Zoom**: 60%–110% in 10% steps (scale the canvas inner layer, `transform-origin: center`). **Undo** resets positions + zoom. **Publish** toggles to green "Published ✓".

### 5.6 Grass hills (core effect)
- Element: `<canvas>`, full width, `aspect-ratio: 21 / 9`, `position: absolute`, **bottom edge 10.5rem below the hero's bottom** (`bottom: -10.5rem`), `pointer-events: none`, z-index 2.
- Parallax: translate up to **1.2rem horizontally**, **0.5rem vertically**, *against* the cursor.
- Pipeline:
  1. Play wind clip once (hidden `<video muted playsinline>`), capture a frame every ~**0.12s** (~40 frames) into **1440×617** textures.
  2. Fragment shader keying out flat blue:
     ```glsl
     float d = c.b - max(c.r, c.g);
     float a = 1.0 - smoothstep(0.05, 0.26, d);
     c.b = min(c.b, max(c.r, c.g) + 0.02);
     gl_FragColor = vec4(c.rgb * a, a);   // premultiplied
     ```
  3. Frame index = smoothed cursor X (0 → left edge, 1 → right edge); blend the two nearest frames.
  4. Idle sway: two summed sines, about **±9%**.
- Fallbacks: until clip is cached, draw the still through the same shader (no opacity fades). Reduced motion → still only. No WebGL → plain green gradient band (`linear-gradient(#5DBB46, #2E8B3A)`).

### 5.7 Customer logo marquee
- Absolute, **4.4rem** above hero bottom, z-index 4, full width, `overflow: hidden`.
- Mask on both sides: `mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent)`.
- Track scrolls left, **36s linear infinite**; duplicate the list so the loop is seamless (`translateX(-50%)`).
- Each item: white, **2.2rem / 600**, **7.6rem** spacing, simple SVG glyph + wordmark. Names: **zentiq, Pagewell, Clovr, Unibit, Cronda, Orbyn**.

---

## 6. Use Cases section

### 6.1 Section frame
- Background white; padding **9.3rem 4.4rem 9rem**.
- **Tag**: grey pill (`--tag-grey`), padding-right 1.4rem, with a **3rem** black disc + white layers icon, then "USE CASES" (1.2rem / 500 / uppercase).
- **Header row**: flex, `align-items: flex-end`, `justify-content: space-between`, margin-top 2.7rem. Left h2 "Automation for / every department" (5.4rem). Right paragraph, `width: 46.8rem`, 2.15rem.
- ≤900px: header stacks (column, gap 2.4rem), paragraph width 100%.

### 6.2 Card grid
```css
.cards { display: grid; gap: var(--grid-gap); margin-top: 6rem; }
.cards .row1 { display: grid; grid-template-columns: 49.8fr 84.2fr; gap: var(--grid-gap); }
@media (max-width: 900px) { .cards .row1 { grid-template-columns: 1fr; } }
```
Row 1 = card 1 + card 2; Row 2 = card 3 full width.

### 6.3 Card base (all three)
- Height `--card-h` (44.6rem), bg `--navy`, `overflow: hidden`, `position: relative`, square corners.
- Layers (bottom → top): faint **4rem** dot grid (`rgba(255,255,255,.06)`) → thin `--w-28` arcs & rounded outline decoration (SVG/borders) → grass image → navy fade at bottom (`linear-gradient(transparent, var(--navy))`) → scene → text.
- Grass image: top edge dissolves into navy via `mask-image: linear-gradient(to bottom, transparent, #000 45%)`. Pointer over the card shifts the image up to **1.6rem *against* the pointer** (eased).
- Entrance: `translateY(4rem); opacity: 0` → rest on scroll (IntersectionObserver, threshold .2, `.8s var(--ease-out)`).
- Text: title 2.5rem / text 1.65rem. Cards 1 & 2: **centred**, at the top. Card 3: **bottom-left**.
- Grass sources: cards 1 & 2 use the **card hill** image; card 3 uses the **grass close-up** image.

### 6.4 Card 1 — Business Operations (physics toy)
- Two white discs: **9.6rem** (black briefcase icon, up-left) and **7.4rem** (two overlapping black "$" coins, down-right), joined by a thick white rod (**.9rem**), rod length fixed at **12.3rem** between centres.
- Behaviour: each disc is spring-pulled to its home position; attracted to the cursor within ~**20rem**; can be grabbed (pointer capture) and flung; distance constraint keeps them 12.3rem apart so pulling one swings the other. Render with `transform: translate3d()`; rod via rotated element or SVG line.

### 6.5 Card 2 — Finance & Accounting (pipeline)
- Row of three translucent step cards (`rgba(255,255,255,.12)`, backdrop blur .8rem, `1px solid var(--w-28)`), joined by short white lines, starting off the left edge so the first is cropped.
- Steps: "Trigger ⋮ / New employee record created", "Extract Data ⋮ / Capture Invoice Information", "Validate ⋮ / Validate employee data" + four tiny black tags (name, email, type, date).
- Hover on a step: `translateY(-.4rem)`, brighter bg (`rgba(255,255,255,.2)`), a white pulse travels along the lines leading to it. Idle: a pulse runs along one line every **1.4s**.
- Cursor follower: small arrow + black pill label (round avatar + text) that follows the pointer inside the card with soft lag (lerp ~.15). Label text per step: **"good flow"**, **"ship it"**, **"approved"**. Rests beside step 2 when pointer leaves.
- Avatars: CSS crops of the single 3×2 avatar sheet via `background-size: 300% 200%` and `background-position` (0/50/100% × 0/100%).

### 6.6 Card 3 — Sales & CRM (interactive chart)
- Scene occupies the **right 60%**. Contents: "Lead Qualification Trend", a green percentage + "Conversion Increase", thin white rising curve (SVG path, `stroke-width: .2rem`) with a faint white fill gradient beneath.
- A **cream dot** (`--cream`) with a halo (`box-shadow: 0 0 0 .8rem rgba(245,235,208,.25)`) rides the curve at the pointer's X; a white pill beside it shows lead count; a dashed drop-line goes to the bottom.
- Mapping: count ≈ **38 → 260**, percent **+4% → +27%**. Rest state: **"124 leads"**, **"+18%"**.

---

## 7. Motion

| Token | Value |
|---|---|
| Entrance | `.8s var(--ease-out)` |
| Stagger | `.07s` between siblings |
| Hover | `.25s ease` on `transform`, `opacity`, `background-color` |
| Tilt easing | `current += (target − current) * 0.08` each rAF |
| Connector march | `1s linear infinite` |
| Marquee | `36s linear infinite` |
| Pulse (card 2) | every `1.4s` |

Never add new durations or curves. Use `will-change` sparingly (dashboard, grass canvas, dragged items only).

---

## 8. Responsive

| Breakpoint | Changes |
|---|---|
| ≤ 900px | Root scale `min(100vw/80, 10px)`. Nav links hidden. Dashboard narrows to **74rem**, right panel removed. Section header stacks. Cards → one column. |
| ≤ 560px | Root scale `100vw/46`. "Login" hidden. h1 **4.6rem**. Hero buttons stack. Dashboard **60rem** wide, offset so its **left part** shows. h2 **4.2rem**. |

Test at 1440, 1024, 900, 768, 560 and 390px. No horizontal scrollbar at any of them.

---

## 9. Accessibility

- Contrast: white text on `--blue` / `--navy` passes AA; never put `--muted` on blue.
- All interactive elements keyboard reachable with visible `:focus-visible`.
- Decorative SVGs/images: `aria-hidden="true"`; the grass canvas has `aria-hidden="true"`.
- Draggable steps: also support arrow-key nudging (`.8rem` per press) with `tabindex="0"` and `role="group"` + label.
- Respect `prefers-reduced-motion` (see Golden rule 8).

---

## 10. Naming & code conventions (for agents)

- **Class naming**: BEM-lite, lowercase kebab: `.hero`, `.hero__copy`, `.dash`, `.dash__sidebar`, `.step--dragging`, `.card--finance`.
- **CSS file order**: tokens → reset/root → layout → components (in page order) → utilities → responsive overrides → reduced-motion.
- **One declaration block per selector**; group media queries at the bottom, not inline.
- **No `!important`**, no ID selectors for styling, no inline styles except JS-driven `transform` / CSS variables (`--mx`, `--my`, `--tilt-x`).
- **JS-to-CSS bridge**: JS writes only CSS custom properties or `transform`; all visual rules live in CSS.
- **Z-index**: only the values in §4. Do not add new ones.
- **Comments**: section banners `/* ===== Hero ===== */`; reference the §number from this doc where useful.

---

## 11. Asset registry

| Key | Use | URL |
|---|---|---|
| `wind-clip` | Hills video (2206×946, 24fps, 5.04s, no audio) | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261204_012027_448324b2-f1f7-48a8-8981-0699adc017d7.mp4 |
| `hills-still` | First frame, flat blue | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_011841_525d6bab-30c3-4351-8bc6-64494d1c6e19.png&w=1600&q=88 |
| `card-hill` | Cards 1 & 2 (21:9) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_011352_4b303e86-b02b-4b54-b032-b156a30b93df.png&w=1600&q=88 |
| `card-grass` | Card 3 (21:9) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_011418_dc4d707b-fbde-44d3-8e67-c8d60191cc44.png&w=1800&q=88 |
| `avatars` | 3×2 sheet, six headshots | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261202_130651_c9bdb65d-3c1a-46b7-8fca-9306bb4f480f.png&w=600&q=88 |
| Fonts | Newsreader + Geist | https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Newsreader:opsz,wght@6..72,300;6..72,400&display=swap |

Everything else (logo, icons, customer logos, dashboard, card scenes) is HTML/CSS/inline SVG. No extra media.

---

## 12. Pre-commit checklist

- [ ] No `px` except hairlines and media queries
- [ ] No hard-coded hex outside `:root`
- [ ] Newsreader only on h1/h2, weight 300, −.05em
- [ ] No border-radius other than `0`, `--r-bar`, pill, circle
- [ ] Only `transform`/`opacity` animated
- [ ] Reduced-motion path works (still frame, no marquee/tilt)
- [ ] Z-index values match §4
- [ ] Verified at 1440 / 900 / 560 with no horizontal scroll
- [ ] Focus states visible on every interactive element
