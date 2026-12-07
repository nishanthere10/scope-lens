# Round 2 product pass — verification (7 Dec 2026)

## Automated

| Check | Command | Result |
|---|---|---|
| Backend tests | `.venv\Scripts\python -m pytest -q` | **36 passed** (3.6s) |
| Frontend build | `cd frontend; npm run build` | **Compiled successfully**; 5 static routes; TS strict |
| API health | `GET /health` | `ok` |
| Frontend | `GET /app` | `200` |

## First test (spec §6) — live API, 1440×1000

Request: `Build a modern website quickly.`

| Field | Value |
|---|---|
| Score | **13.0%** |
| Blockers | **1 / 4** |
| Confirmed slots | **1 / 12** — Deliverables (“website”) |
| Unclear | Deadline (“quickly”) + Features (“modern”); Vague language panel lists both decisions |
| Missing | 10 slots, each actionable |
| Questions | 8, order `pages → features → deadline → content_owner → assets → budget → acceptance → approver` |
| AI tags | 3 (`source=model`) — proves the model call is real |
| Elapsed | ~5.1s |

## Follow-up merge (§5.6) — live

Answers merged:
`Pages: Home, Menu and Contact. Launch by March 15. Budget $10k. Features: online ordering and checkout.`

| Field | Value |
|---|---|
| Score | **56.5%** |
| Blockers | **4 / 4 confirmed** |
| Slots flipped | 4 — Pages, Features, Deadline, Budget |
| Still open | 7 non-blockers (Content Owner, Assets, Acceptance, Approver, Revisions, Hosting, Maintenance) |
| Request pane | title becomes “Request + follow-up”; answers appended verbatim |
| Diff panel | `4 slots changed · +4 confirmed · 0 blockers still open` |
| Export | Markdown gains a “Follow-up changes” section |

## UI measurements

| Viewport | Result |
|---|---|
| 1440×1000 | `.app-shell` = 1000px; document scroll = 1000px; request pane top 131px before and after scrolling results 1200px (pinned); right column scrolls |
| 1440×1000 checklist | 4/4 items wrap; `scrollWidth == clientWidth`, `scrollHeight == clientHeight`; 0 clipped |
| 1440×1000 points | 12 slot cards, no duplicate quote card; 9 “Ask the client →” cards |
| 1440×1000 Missing → question | click asks; Questions tab selected; focused textarea `question-0`; labels `Closes: Pages / Screens`; no raw `Slot:` / `Rank:` |
| 390×844 | `scrollWidth == clientWidth == 390`; document scroll; single heading “Request status”; lexicon + follow-up present |
| Landing | exactly one `/app` link (“Open the analyzer”); cards visible after 2.2s fail-safe; footer names `openai/gpt-oss-120b` and the retirement |

## Screenshots

`%TEMP%\opencode\r2b-followup-1440.png`, `r2b-checklist-1440.png`,
`r2b-question-focus-1440.png`, `r2b-app-390.png`, `r2c-landing-full.png`.

## Remaining before submission

1. Deploy API (Render) + frontend (Vercel); set `GROQ_API_KEY`,
   `SCOPELENS_HMAC_SECRET`, `SCOPELENS_CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`.
2. Replace the reconstructed Round 1 lexicon/slots if the originals surface.
3. Write the 6-page PDF and fill the links in `SUBMISSION.md`.
4. Commit the uncommitted work (all changes since `d44f057`).
