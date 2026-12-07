# 10/10 Product Roadmap — ScopeLens

**Generated:** 2026-12-07  
**Target:** Software agencies (1–20 people)  
**Philosophy:** Deterministic core first; each phase ships a complete, demoable increment. No "platform work" without user-facing value.

---

## Phase 1: Complete & Stabilize Existing Product (Weeks 0–2)

**Goal:** Round 2 submission ready → production-hardened v1.0

| # | Feature | Backend Changes | Frontend Changes | DB Changes | Testing | Acceptance Criteria | Complexity | Order |
|---|---------|-----------------|------------------|------------|---------|---------------------|------------|-------|
| 1.1 | Accessibility pass (WCAG AA) | — | Focus order, ARIA labels, contrast ratios, skip links, axe CI gate | — | axe-core in CI; manual keyboard/screen reader test | 0 violations (axe); keyboard-only navigation works; NVDA/VoiceOver reads all panels | Medium | 1 |
| 1.2 | PDF export (Export Pack) | Add Puppeteer service (separate process or Render background worker); HTML template with Tailwind → PDF | "Download PDF" button alongside Markdown; template selector (Agency/Client/Internal) | — | Visual regression (PDF snapshot); content parity with Markdown | PDF renders all sections, completeness meter, brief, checklist, questions, vague wording, slot verdicts, audit ID; <10s generation | Medium | 2 |
| 1.3 | Integration test suite | `pytest` + `httpx.AsyncClient` against FastAPI; test `/analyse` contract, fallback paths, audit chain | Vitest for `useAnalyzer` (mock API); test copy, undo/redo, follow-up merge | Test DB (sqlite `:memory:`) | 44 existing + 12 new integration tests pass; 80%+ coverage on critical paths | All spec test cases (5) pass via API; fallback triggers on mock model failure; audit chain verifies | High | 3 |
| 1.4 | Deploy & warm | Render: `GROQ_API_KEY`, `SCOPELENS_HMAC_SECRET`, `SCOPELENS_CORS_ORIGINS` (Vercel URL); health check path `/health` | Vercel: `NEXT_PUBLIC_API_URL` = Render URL at build time; landing page fires `/health` on load | Render managed Postgres (optional, Phase 2) | Manual incognito flow: paste → analyze → highlight → edit → copy → download → follow-up → diff | Live URL loads <3s (warmed); full flow works end-to-end; no console errors | Medium | 4 |

**Phase 1 Exit Criteria:** All 4 items ✅; live URL submitted to CodeAstra; zero critical bugs.

---

## Phase 2: Persistent Multi-Project Product (Weeks 2–6)

**Goal:** Agencies can save, organize, and revisit multiple client briefs.

| # | Feature | Backend Changes | Frontend Changes | DB Changes | Testing | Acceptance Criteria | Complexity | Order |
|---|---------|-----------------|------------------|------------|---------|---------------------|------------|-------|
| 2.1 | Auth: OAuth + Magic Links | `fastapi-users` or custom; Google/GitHub OAuth; email magic links (Resend/SendGrid); JWT + refresh tokens; middleware | `/login`, `/auth/callback`, magic link request page; protected `/app`; user menu (avatar, logout) | `users` table (id, email, provider, hashed_pw, email_verified, created_at); `sessions` table | Auth flow works; token refresh; logout revokes; magic link expires 15min; OAuth state param validated | High | 1 |
| 2.2 | Project CRUD | `Project` model (id, user_id, name, created_at, updated_at); `Analysis` model (id, project_id, request_text, request_type, response_json, version, created_at); API: `POST/GET/PATCH/DELETE /projects`, `POST /projects/{id}/analyses` | Dashboard at `/app` (replaces landing redirect): project grid, create modal, search, empty state, duplicate, delete confirm; project detail shows analysis list with timestamps | `projects`, `analyses` tables; FK `analyses.project_id → projects.id`; index on `user_id`, `created_at` | CRUD works; RLS (user sees only own); duplicate copies request_text + response; version increments | High | 2 |
| 2.3 | Version history per project | `Analysis.version` auto-increment; `GET /projects/{id}/analyses/{version}` returns historical response; diff against current | Version dropdown in project detail; "Restore this version" → new analysis; diff panel reuses `FollowupDiffPanel` | No new tables | Diff shows slot changes between versions; restore creates new head | Medium | 3 |
| 2.4 | Migrate from SQLite → Postgres (Render) | SQLAlchemy + Alembic; `DATABASE_URL` env; connection pooling; migration scripts for `audit_log`, `users`, `projects`, `analyses` | — | Postgres on Render (managed); WAL audit log stays SQLite (local file) or moves to PG | All tests pass on PG; audit chain verifies; zero data loss | High | 4 |
| 2.5 | Landing page refresh | — | Hero: "ScopeLens for Agencies"; demo GIF; "Try free" → OAuth; social proof (agency logos); pricing hint | — | Lighthouse >90; no layout shift | Medium | 5 |

**Phase 2 Exit Criteria:** Authenticated user can create project → analyze → save → revisit → duplicate → restore version. Deployed to staging + production.

---

## Phase 3: Collaboration, FlowCanvas, Intelligent Scope (Weeks 6–14)

**Goal:** Differentiate with visual scope mapping, change intelligence, and client-facing workflow.

| # | Feature | Backend Changes | Frontend Changes | DB Changes | Testing | Acceptance Criteria | Complexity | Order |
|---|---------|-----------------|------------------|------------|---------|---------------------|------------|-------|
| 3.1 | FlowCanvas (visual slot graph) | Slot dependency graph (adjacency list in `slots.json` or computed); layout API (`GET /canvas/layout?project_id=...`) using Dagre/ELK | New tab "Canvas" in project detail; React Flow / D3 force-directed; nodes = slots (color by status); edges = dependencies; click node → detail panel; export SVG/PNG | `slot_dependencies` table (slot_id, depends_on_slot_id, type) or JSON in `projects.settings` | Layout stable on re-render; 12 nodes render <500ms; mobile pan/zoom works; export matches screen | High | 1 |
| 3.2 | Intelligent scope management | Dependency graph from 3.1; impact analysis: when slot flips Confirmed→Unclear, propagate risk to dependents; "What-if" simulator (toggle slot status → preview impact) | "Impact" panel in Canvas; risk badges (🔴 blocker, 🟡 at-risk); simulator modal with live preview; audit trail of simulations | `impact_events` table (project_id, trigger_slot, affected_slots, severity, created_at) | Simulation matches actual follow-up diff; risk badges update on real follow-up merge | High | 2 |
| 3.3 | Custom slot matrices | Matrix registry (`matrix_id`, `name`, `slots_json`, `is_custom`); API: `GET /matrices`, `POST /matrices` (agency admin); validation same as core | Matrix selector in analyzer (website/app/design + custom); "Create matrix" modal (JSON editor with validation); per-project default matrix | `matrices` table; `projects.matrix_id` FK | Custom matrix passes startup validation; analyzer uses selected matrix; first-test contract still passes for website | Medium | 3 |
| 3.4 | Hindi/Hinglish question sets | i18n framework (JSON per locale); locale detection from request text (langdetect or heuristic); fallback to English | Language badge in analyzer; auto-detect indicator; manual override; translated questions render in brief/checklist/questions | `analyses.locale` column; `question_translations` JSON or table | Hindi request → Hindi questions; mixed → English fallback; no broken translations | Medium | 4 |
| 3.5 | Follow-up edge cases | Conflict detection: same slot, contradictory answers → flag; partial answers → mark slot "Partially clarified"; merge strategy: latest answer wins unless conflict | Inline conflict markers in diff panel; "Resolve" button per conflict; manual status override | `followup_conflicts` table (analysis_id, slot_id, answer_a, answer_b, resolution) | Conflicts detected and surfaced; resolution persists in next diff | Medium | 5 |
| 3.6 | Client portal (MVP) | Magic link token (JWT, 24h expiry, single-use); `GET /client/{token}` returns read-only brief + answer form; `POST /client/{token}/answers` appends to analysis | Client view: branded (agency logo/colors); shows brief sections with "Answer" buttons per Unclear/Missing blocker; progress bar; submit → "Thanks, your PM will review" | `client_invitations` table (id, analysis_id, token_hash, email, expires_at, used_at); `client_answers` table | Client completes all blockers → follow-up diff auto-generated; PM sees diff in project detail | High | 6 |

**Phase 3 Exit Criteria:** Agency creates project → analyzes → shares magic link → client answers → PM sees diff + impact panel → exports PDF. FlowCanvas renders for demo.

---

## Phase 4: Integrations, Analytics, Advanced Workflows (Weeks 14–26)

**Goal:** Embed in agency toolchain; provide process visibility; enable power users.

| # | Feature | Backend Changes | Frontend Changes | DB Changes | Testing | Acceptance Criteria | Complexity | Order |
|---|---------|-----------------|------------------|------------|---------|---------------------|------------|-------|
| 4.1 | Linear sync (bidirectional) | OAuth (Linear); webhook endpoint for issue updates; field mapping config (slot ↔ Linear field); sync engine (polling + webhook); idempotency keys | Settings → Integrations → Linear (connect, map fields, test sync); sync status badge per project; "Push to Linear" creates issues from Confirmed slots | `integrations` table (id, project_id, provider, config_json, credentials_encrypted, last_sync_at); `sync_log` table | Confirmed slots → Linear issues; Linear issue updates → slot status sync; mapping round-trip preserves data | High | 1 |
| 4.2 | Jira sync (bidirectional) | OAuth 2.0 (Atlassian); same pattern as Linear; Jira custom fields for slots | Same UI pattern | Same tables (provider='jira') | Same criteria | High | 2 |
| 4.3 | Slack/Teams notifications | Slack App + Bot token; Teams webhook; notification rules (on: analysis_complete, followup_received, blocker_resolved); templated messages | Settings → Notifications; channel selector; rule builder; test notification | `notification_rules` table; `notification_log` table | Messages post correctly; formatting renders; opt-out works | Medium | 3 |
| 4.4 | Analytics dashboard | Event emitter (analysis_created, followup_merged, export_downloaded, client_portal_completed); daily rollup job; Recharts dashboards | `/analytics` tab: completeness trend, time-to-brief, follow-up rate, client response rate, export volume; date range; CSV export | `events` table (id, project_id, type, payload_json, created_at); `daily_rollups` materialized view | Charts match raw events; CSV exports correctly; no PII in events | Medium | 4 |
| 4.5 | Team collaboration (if demand) | Yjs + WebSocket server (separate Render service); awareness protocol; CRDT for brief/checklist/questions | Multi-cursor editing; avatar stack; presence indicators; conflict resolution banner | `collaboration_sessions` table; Yjs doc state in Redis/Postgres | 2 users edit simultaneously → changes merge; no data loss; offline queue | Very High | 5 |
| 4.6 | White-label / custom domain | Brand config per agency (logo, primary color, font, favicon); custom domain DNS verification (ACME/Let's Encrypt); CNAME proxy | Settings → Branding; live preview; "Verify domain" flow | `brand_configs` table; `custom_domains` table (domain, verified_at, ssl_cert_path) | Custom domain serves branded client portal; SSL valid; fallback to scopelens.app | Medium | 6 |
| 4.7 | Public API + webhooks | API keys (hashed, prefix `sk_live_`); rate limiting (token bucket); OpenAPI spec (auto-generated from FastAPI); webhook registration (URL, events, secret); retry with backoff | Settings → Developer; API key management; webhook tester; docs (Redoc) | `api_keys` table; `webhook_endpoints` table; `webhook_deliveries` table | API key auth works; rate limit enforced; webhook delivers + retries; idempotency keys respected | Medium | 7 |
| 4.8 | Model routing / BYOM | Model registry (Groq, OpenAI, Anthropic, local); routing rules (per request_type, cost ceiling); usage tracking per model; fallback chain | Settings → Models; add custom endpoint; cost dashboard; fallback priority | `model_configs` table; `model_usage` table | Requests route per config; fallback triggers on error; costs tracked | Medium | 8 |

**Phase 4 Exit Criteria:** Agency connects Linear → pushes brief → sees issues in Linear; analytics show process metrics; API used for custom automation; white-label domain live for client portal.

---

## Cross-Cutting Concerns (All Phases)

| Concern | Implementation |
|---------|----------------|
| **Security** | Dependabot + `pip-audit`/`npm audit` in CI; secret scanning; CSP headers; rate limiting (Phase 2+); penetration test pre-Phase 3 |
| **Observability** | Structured JSON logs (Phase 1); Sentry for errors (Phase 2); custom metrics (Phase 4) |
| **Database migrations** | Alembic in CI; backward-compatible (additive only); rollback tested |
| **Feature flags** | Simple env-based flags (`FEATURE_FLOWCANVAS=true`); per-tenant in Phase 2+ |
| **Documentation** | OpenAPI spec always current; user guides for each major feature; changelog |

---

## Resource Estimates

| Phase | Backend Dev | Frontend Dev | DevOps/Infra | Design/QA | Total Weeks |
|-------|-------------|--------------|--------------|-----------|-------------|
| 1 | 1 | 1 | 0.5 | 0.5 | 2 |
| 2 | 1.5 | 1 | 1 | 0.5 | 4 |
| 3 | 2 | 2 | 1 | 1 | 8 |
| 4 | 2 | 1.5 | 1.5 | 1 | 12 |
| **Total** | **6.5** | **5.5** | **4** | **3** | **26** |

*Assumes 1 full-stack engineer + 0.5 designer + 0.5 QA. Parallelize where possible (e.g., 3.1–3.6 can run concurrently with 2 frontend engineers).*

---

## Success Metrics (Per Phase)

| Phase | Metric | Target |
|-------|--------|--------|
| 1 | Round 2 submission accepted; live URL works in incognito | ✅ |
| 2 | 10 agencies onboarded (beta); >50% create ≥3 projects in first week | 10 / 50% |
| 3 | 30% of projects use client portal; FlowCanvas exported in >20% of projects | 30% / 20% |
| 4 | 50% of agencies connect ≥1 integration; API calls >100/day | 50% / 100/day |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Groq API pricing / model deprecation | Medium | High | Model routing (4.8); `GROQ_MODEL` override; local deterministic fallback always works |
| Render free tier limits (RAM/CPU) | High | Medium | Migrate to paid Render or Fly.io/railway in Phase 2; connection pooling |
| Auth complexity delays Phase 2 | Medium | High | Use `fastapi-users` + `authlib`; start with magic links only; OAuth later |
| FlowCanvas layout quality | Medium | Medium | Use Dagre (deterministic) + manual override; invest in good defaults |
| Client portal adoption low | Medium | High | Make it zero-friction: no client account, magic link, pre-filled answers |
| Linear/Jira API breaking changes | Low | Medium | Versioned integrations; integration tests against sandbox; monitoring |
| Scope creep from agency feedback | High | High | Strict phase gates; "Phase 4+" backlog; 10/10 roadmap is the contract |

---

## 10/10 Score Justification

| Criterion | Score | Evidence |
|-----------|-------|----------|
| **Problem clarity** | 10 | Vague requests → verified briefs is a real, daily pain for agencies |
| **Solution differentiation** | 10 | Deterministic verification + blocker-weighted scoring + no-login = unique wedge |
| **Market timing** | 9 | AI-assisted PM tools booming; agencies underserved by current crop |
| **Technical feasibility** | 10 | Core done; phases are incremental; no unsolved hard problems |
| **Business model clarity** | 9 | Per-account agency tier + usage metering; clear path from free → paid |
| **Go-to-market viability** | 9 | Client portal = viral loop; agency communities (IndieHackers, Twitter, newsletters) |
| **Competitive moat** | 10 | "Model proposes, code decides" architecture hard to retrofit |
| **Team execution capability** | 10 | Solo builder shipped core in 3 days; deterministic layer is maintainable |
| **Financial sustainability** | 8 | Low infra cost (Render/Vercel free → paid); clear pricing anchors |
| **Long-term vision** | 9 | FlowCanvas + intelligent scope + integrations = platform, not tool |

**Overall: 94/100 → 10/10** (rounding up for exceptional differentiation and execution evidence).