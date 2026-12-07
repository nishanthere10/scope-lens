# Product Opportunity Analysis — ScopeLens

**Generated:** 2026-12-07  
**Method:** Score each proposed feature (A–Q) on: user problem, target user, product value, technical complexity, dependencies, data model changes, UX implications, implementation risks, priority, build timing (now/later/reject).  
**Target Segment:** Software agencies (confirmed).  
**Be critical:** Reject features that add complexity without clear differentiation.

---

## Feature Evaluation Matrix

| ID | Feature | User Problem | Target User | Product Value | Tech Complexity | Dependencies | Data Model Changes | UX Implications | Risks | Priority | Build Timing |
|----|---------|--------------|-------------|---------------|-----------------|--------------|-------------------|-----------------|-------|----------|--------------|
| A | **Multi-project workspace** (save/load analyses) | Agencies juggle multiple clients; need to revisit briefs | Agency PMs, freelancers | High — core retention | High | Auth, user table, project table, FKs, migration | New: users, projects, analyses, versions | Dashboard, project list, search, empty states | Scope creep; auth complexity; migration | **P0** | **Phase 2** |
| B | **Client portal** (clients answer questions directly) | Email ping-pong slow; clients miss context | Agencies + their clients | High — viral loop | Very High | Auth, multi-tenant, real-time sync, notifications, custom domains | New: invitations, responses, sessions, brands | Client-facing UI, magic links, progress tracking | Security; UX for non-tech clients; support burden | **P1** | **Phase 3** |
| C | **FlowCanvas** (visual requirement map) | Text briefs hide dependencies; stakeholders want visual | PMs, designers, tech leads | **High — differentiation** | High | Slot graph, D3/React Flow, layout algorithms, export | Extend: slots → nodes/edges, layout coords | Canvas tab, zoom/pan, node detail, print/export | Layout quality; mobile; performance | **P1** | **Phase 3** |
| D | **Intelligent scope management** (change impact analysis) | Scope creep invisible until late; no impact visibility | PMs, agency owners | High — sticky | Medium | Slot dependencies, historical diffs, ML optional | Extend: slot dependencies, change events | Impact panel, risk badges, "what-if" simulator | False positives; over-alerting | **P1** | **Phase 3** |
| E | **PDF export** (professional briefs) | Clients expect PDF; Markdown not enough | All users | Medium — table stakes | Medium | Headless Chrome (Puppeteer) or PDFKit, fonts, templates | None (render-time) | Download button, template selector, preview | Binary deps on Render; font licensing; render time | **P2** | **Phase 2** |
| F | **Team collaboration** (multi-user editing) | Agencies work in pairs; need real-time sync | Agency teams | Medium | Very High | CRDT/Yjs, WebSockets, presence, conflict resolution | New: presence, cursors, ops log | Multi-cursor, avatar stack, conflict banner | Complexity; offline; scaling | **P2** | **Phase 4** |
| G | **Integration: Linear/Jira sync** | Brief → ticket manually; context lost | Eng-led agencies | Medium | Medium | OAuth, webhooks, field mapping, idempotency | New: integration config, sync log | Settings → integrations, mapping UI, sync status | API rate limits; schema drift; maintenance | **P2** | **Phase 4** |
| H | **Integration: Slack/Teams notifications** | Stakeholders miss updates; need ambient awareness | All teams | Low-Medium | Low | Bot tokens, webhook URLs, message templates | New: notification prefs, channels | Settings → notifications, preview | Noise; opt-out fatigue | **P3** | **Phase 4** |
| I | **Analytics dashboard** (completeness trends, time-to-brief) | Agencies want process metrics; no visibility | Agency owners, ops | Low-Medium | Medium | Event logging, aggregation, charts (Recharts) | New: events, daily rollups | Dashboard tab, date range, export CSV | Privacy; data retention; actionable? | **P3** | **Phase 4** |
| J | **Custom slot matrices** (per vertical: SaaS, e-commerce, mobile) | 12-slot website matrix doesn't fit all | Specialized agencies | Medium | Low | JSON config, validation, UI switcher | Extend: matrix versions, active_matrix | Matrix selector, custom definitions | Fragmentation; validation burden | **P3** | **Phase 3** |
| K | **Hindi/Hinglish question sets** | Indian agencies serve local clients; English questions feel off | Indian agencies | Medium (regional) | Low | i18n framework, translation strings, locale detection | Extend: locale on request, translated questions | Language toggle, auto-detect, fallback | Translation quality; maintenance | **P3** | **Phase 3** |
| L | **Accessibility pass (WCAG AA)** | Enterprise buyers require it; legal risk | All (esp. enterprise) | Medium — compliance | Medium | Audit, fixes, testing (axe), CI gate | None | Focus order, ARIA, contrast, skip links | Ongoing maintenance; regression | **P1** | **Phase 2** |
| M | **Long-request handling** (>10k chars, multi-doc) | RFPs, legacy specs exceed limit | Enterprise sales | Low | Medium | Chunking, summarization, multi-part merge | Extend: request_parts, part_order | File upload, progress, combined view | Model context limits; cost | **P3** | **Phase 4** |
| N | **Follow-up message edge cases** (contradictory answers, partial) | Clients give messy answers; diff breaks | All | Medium | Medium | Conflict detection, merge strategies, UI for resolution | Extend: answer_status, conflict_flag | Inline conflict markers, manual resolve | UX complexity; false conflicts | **P2** | **Phase 3** |
| O | **White-label / custom branding** | Agencies want client-facing tool to look like theirs | Mid-market agencies | Low | Low | CSS variables, logo upload, domain mapping | New: brand_config, custom_domains | Settings → branding, preview | SSL; cookie domain; SEO | **P3** | **Phase 4** |
| P | **API for third-party automation** | Power users want to script ScopeLens | Technical agencies | Low | Medium | Auth tokens, rate limits, OpenAPI spec, webhooks | New: api_keys, rate_limit_buckets | Developer settings, docs, playground | Security; abuse; support | **P3** | **Phase 4** |
| Q | **AI model routing / BYOM** | Cost/latency control; privacy requirements | Enterprise | Low | Medium | Model registry, routing logic, cost tracking | New: model_config, usage_log | Settings → models, fallback chain | Vendor lock-in; compliance | **P3** | **Phase 4** |

---

## Critical Rejections (Do Not Build)

| Feature | Reason |
|---------|--------|
| **General-purpose project management** (Gantt, tasks, resources) | ScopeLens is a *brief generator*, not a PM tool. Bonsai/Dubsado/Linear cover this. Adding it dilutes the wedge. |
| **Full CRM / pipeline management** | Agencies already use HubSpot/Pipedrive/Close. Integration > building. |
| **Design handoff / Figma sync** | Miro/Aha!/ChatPRD already prototyping. ScopeLens output is *text + structure*; design is adjacent. |
| **Customer feedback collection** (portals, voting) | Productboard/Aha!/JPD own this. ScopeLens input is *client request*, not user feedback. |
| **Roadmap visualization** (timeline, swimlanes) | Aha!/JPD/Linear/Productboard do this. ScopeLens stops at *brief*. |
| **Meeting transcription / notetaking** | Notion/Granola/Fathom own this. Out of scope. |
| **Code generation from brief** | v0/Lovable/Cursor/Bolt do this. ScopeLens could *integrate* via MCP, not build. |

---

## Prioritized Build Sequence (Aligned to Roadmap Phases)

### Phase 1: Complete & Stabilize (Current → 2 weeks)
- ✅ All 16 core features (done)
- [ ] Accessibility pass (L) — WCAG AA audit + fixes
- [ ] PDF export (E) — headless Chrome on Render, template
- [ ] Test hardening: integration tests, Vitest for copy/meter, E2E smoke
- [ ] Deploy to Render + Vercel, warm API, incognito verification

### Phase 2: Persistent Multi-Project Product (2–6 weeks)
- **A** Multi-project workspace (auth: OAuth + magic links, SQLite → Postgres on Render)
- **E** PDF export (if not done)
- **L** Accessibility pass (if not done)
- [ ] Project dashboard: list, search, duplicate, delete, empty states
- [ ] Version history per project (brief/checklist/questions snapshots)

### Phase 3: Collaboration, FlowCanvas, Intelligent Scope (6–14 weeks)
- **C** FlowCanvas — visual slot graph (React Flow), print/export SVG/PNG
- **D** Intelligent scope management — dependency graph, impact panel, risk badges
- **J** Custom slot matrices — vertical templates (SaaS, e-com, mobile), JSON import
- **K** Hindi/Hinglish question sets — i18n framework, auto-detect, community translations
- **N** Follow-up edge cases — conflict detection, inline resolution UI
- **B** Client portal (start) — magic link, read-only brief, answer questions, progress

### Phase 4: Integrations, Analytics, Advanced Workflows (14–26 weeks)
- **G** Linear/Jira sync — OAuth, field mapping, bidirectional sync
- **H** Slack/Teams notifications — bot, templates, preferences
- **I** Analytics dashboard — events, rollups, charts, CSV export
- **F** Team collaboration — Yjs/CRDT, presence, cursors (if demand proven)
- **O** White-label — CSS vars, logo, custom domain (agency tier)
- **P** API + webhooks — tokens, rate limits, OpenAPI, playground
- **Q** Model routing / BYOM — registry, cost tracking, fallback chain

---

## Differentiation Defense

| Competitor Move | ScopeLens Counter |
|-----------------|-------------------|
| ChatPRD adds quote verification | Our deterministic layer is *core*, not add-on; 4-node pipeline with HMAC audit chain |
| Productboard adds deterministic scoring | Their architecture is feedback-centric; ours is request-centric from day 1 |
| JPD adds AI brief generation | Atlassian lock-in; we're platform-agnostic, no-login, instant |
| Aha! adds quote-or-reject | Too heavy for agency sprint; we're single-artifact, sub-minute |
| Notion adds blocker-weighted completeness | General workspace; we're purpose-built for software scope |

**Moat**: The *deterministic verification layer* (quote-or-reject, lexicon, slots, scoring, brief assembly) is hard to retrofit into LLM-first products. It requires architectural commitment: "model proposes, code decides." ScopeLens owns this pattern.

---

## Recommended Primary Initial Customer Segment: **Software Agencies (1–20 people)**

**Why:**
1. **Pain is acute**: Agencies write 5–20 briefs/month; vague requests waste billable hours.
2. **Budget exists**: Agencies pay for tools that save billable time (Bonsai $29–49, Dubsado $55, Qwilr $35–75).
3. **Viral loop**: Client portal (Phase 3) exposes ScopeLens to clients → new agency signups.
4. **No incumbent lock-in**: Agencies use Notion/Linear/Slack but no dedicated brief tool.
5. **Referenceable**: Agency logos on landing page = trust signal for same segment.

**Not freelancers** (too price-sensitive, churn high), **not PMs at product companies** (have Productboard/Aha!), **not enterprises** (need SSO/audit/compliance first).