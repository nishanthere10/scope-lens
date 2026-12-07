# Current Product Audit — ScopeLens

**Generated:** 2026-12-07  
**Scope:** Cross-reference `doc-codeastra.md` §4-§7 requirements against actual implementation.

---

## Feature Matrix

| # | Feature | Expected (Spec) | Actual (Implementation) | Key Files | Functions / Evidence | Status | Missing / Gaps | Recommended Action | Priority |
|---|---------|-----------------|------------------------|-----------|---------------------|--------|----------------|-------------------|----------|
| 1 | Confirmed / Unclear / Missing classification | Every extracted point classified as Confirmed/Unclear/Missing with verbatim quote for Confirmed/Unclear | Implemented via 4-node LangGraph pipeline: Extract→Verify→Slot-check→Rank. Model proposes points; deterministic verification enforces quote-or-reject. | `api/agent.py`, `api/verify.py`, `api/extract.py` | `extract_node`, `verify_node`, `slot_check_node`, `rank_node`, `verify_point`, `extract_with_retry` | **IMPLEMENTED** | None | — | — |
| 2 | Verbatim quote verification (quote-or-reject) | Case/whitespace-insensitive matching; returns exact original substring + character span; no match → point dropped & logged | `find_quote` normalizes both strings, falls back to exact match; `verify_point` drops non-matching points with reason; retry once on failure | `api/verify.py:55-114` | `find_quote`, `verify_point`, `verify_points`, `filter_verified_points`, `get_dropped_points` | **IMPLEMENTED** | None | — | — |
| 3 | Click-to-highlight evidence | Click a point → exact source quote highlighted in original request | `PointsPanel.tsx` emits `onHighlight` with quote/start/end; `RequestPane.tsx` renders `<mark>` at computed span; keyboard accessible (Esc to clear) | `frontend/src/components/PointsPanel.tsx`, `frontend/src/components/RequestPane.tsx` | `onHighlight` handler, `Highlight` type, `span` memo in RequestPane | **IMPLEMENTED** | None | — | — |
| 4 | 12-slot website matrix | 12 slots: deliverables, pages, features, content_owner, assets, deadline, budget, acceptance, approver, revisions, hosting, maintenance. Blockers: deliverables, pages, features, deadline. | `slots.json` defines 12 slots with id, name, definition, confirmed_when, blocker, question, rank, category. `slots.py` validates at startup (count, unique ids, blocker set, rank continuity). | `api/slots.json`, `api/slots.py` | `load_slots`, `SLOTS`, `SLOT_BY_ID`, validation logic | **IMPLEMENTED** | None | — | — |
| 5 | Blocker-weighted completeness | Blockers ×3, other scope/deadline ×2, content/style/budget ×1. Score = weighted_confirmed / weighted_total × 100. | `score.py` implements exact weighting; `CompletenessScore` includes per-category breakdown. | `api/score.py`, `api/models.py` | `slot_weight`, `calculate_completeness`, `CompletenessScore` model | **IMPLEMENTED** | None | — | — |
| 6 | Vague-language detector (52-term lexicon) | 52 terms from `scopelens-lexicon-v1.json`; word-boundary matching; each flag names open decision; flags become Unclear points on mapped slot. | `lexicon.json` has 52 terms v1.0; `lexicon.py` implements longest-term-first word-boundary matching with consumed-span tracking; `CATEGORY_TO_SLOT` maps categories to slots. | `api/lexicon.json`, `api/lexicon.py` | `find_lexicon_flags`, `lexicon_points`, `word_pattern`, `_terms_longest_first` | **IMPLEMENTED** | None | — | — |
| 7 | Ranked clarification queue (5–8 questions) | Scope → deadline → content → style; each question names slot it closes; style from lexicon inserted after content. | `brief.py:86-133` builds questions from open slots (sorted by rank), adds style question from lexicon, pads to 5–8 with confirmation questions. | `api/brief.py:86-133` | `assemble_questions`, `_style_question`, `STYLE_SORT_KEY` | **IMPLEMENTED** | None | — | — |
| 8 | Deterministic brief assembly | Brief assembled by code from Confirmed points only; Unclear/Missing render as "To be confirmed"; model never writes brief. | `assemble_brief` groups slots by `SECTION_ORDER` (Scope, Deadline, Content & Assets, Budget, Style & Process); Confirmed slots show quote, others show "To be confirmed". | `api/brief.py:32-48` | `assemble_brief`, `_slot_line`, `SECTION_ORDER` | **IMPLEMENTED** | None | — | — |
| 9 | Editable brief / checklist / questions | In-place editing with undo/redo (30-entry history, 1.2s coalescing); tabs for Brief / Checklist / Questions; add/remove sections/items; focus-on-question deep link. | `BriefEditor.tsx` + `useAnalyzer.ts` state: `brief`, `checklist`, `questions`, `past`/`future` stacks, `pushEdit`/`undoEdit`/`redoEdit`. `focusQuestion` prop scrolls & focuses target question. | `frontend/src/components/BriefEditor.tsx`, `frontend/src/lib/useAnalyzer.ts` | `pushEdit`, `undoEdit`, `redoEdit`, `toggleBriefEdit`, `handleBriefChange`, `handleChecklistChange`, `handleQuestionChange` | **IMPLEMENTED** | None | — | — |
| 10 | Copy functionality | Copy brief, checklist, questions separately; copy quotes from PointsPanel. | `PointsPanel.tsx:229-249` copies deduped quotes; `ExportBar.tsx:102-133` copies per-section text with toast feedback. | `frontend/src/components/PointsPanel.tsx`, `frontend/src/components/ExportBar.tsx` | `copyQuotes`, `copyBrief`, `copyChecklist`, `copyQuestions` | **IMPLEMENTED** | None | — | — |
| 11 | Markdown export (Export Pack) | Single Markdown file containing: original request, completeness breakdown, brief, checklist, questions, vague wording, follow-up changes (if any), slot verdicts, audit id. | `ExportBar.tsx:29-90` `buildMarkdown` composes all sections; `download` creates Blob and triggers save. | `frontend/src/components/ExportBar.tsx:29-90` | `buildMarkdown`, `download` | **IMPLEMENTED** | None | — | — |
| 12 | Follow-up merge + diff | Paste client answers → appended to request text → re-run `/analyse` → diff shows slot verdict changes, confirmed delta, still-open blockers. | `useAnalyzer.ts:169-181` `analyzeFollowup` combines request + `MARKER` + answers, calls `runAnalysis`, builds `FollowupDiff` via `buildDiff`. | `frontend/src/lib/useAnalyzer.ts:169-181`, `frontend/src/components/Followup.tsx` | `analyzeFollowup`, `buildDiff`, `FollowupComposer`, `FollowupDiffPanel` | **IMPLEMENTED** | None | — | — |
| 13 | Change logs / diffs | Diff panel shows: slots that flipped (before→after), confirmed delta, still-open list with blocker badges, dismissible. | `FollowupDiffPanel.tsx:108-160` renders change list and still-open chips; `buildDiff` computes changes from before/after slot arrays. | `frontend/src/components/Followup.tsx:108-160`, `frontend/src/lib/useAnalyzer.ts:39-58` | `buildDiff`, `FollowupDiffPanel` | **IMPLEMENTED** | None | — | — |
| 14 | SQLite audit log + HMAC chain | Append-only WAL SQLite; stores input_hash, request_type, payload (points/slots/completeness/brief), prev_hash, chain_hash; no readable request text. `verify_chain()` recomputes all links. | `audit.py` implements `init_db` (drops legacy table with request_text), `create_audit_entry`, `compute_chain_hash` (HMAC-SHA256), `verify_chain`. `main.py:76-79` writes entry after response. | `api/audit.py`, `api/main.py:76-79` | `init_db`, `create_audit_entry`, `verify_chain`, `compute_input_hash`, `_payload` | **IMPLEMENTED** | None | — | — |
| 15 | LangGraph orchestration (4 nodes) | Extract → Verify → Slot-check → Rank; each node wrapped in safe fallback; never raises; failed points retry once then drop. | `agent.py:180-197` builds `StateGraph` with 4 nodes; `_safe` wrapper catches exceptions; `verify_node` retries failed points once. | `api/agent.py:180-197` | `build_graph`, `_safe`, `extract_node`, `verify_node`, `slot_check_node`, `rank_node` | **IMPLEMENTED** | None | — | — |
| 16 | Model failure fallback | If Groq unavailable / timeout / invalid JSON (after 1 retry) → deterministic extractor runs; API still returns slot checklist, lexicon flags, verified points. | `extract.py:263-295` `extract_with_retry` returns `([], error)` on failure; `deterministic_extract` provides rule-based points; `agent.py:156-166` merges model + rule points. `main.py:59-74` defensive response construction. | `api/extract.py:263-295`, `api/agent.py:156-166`, `api/main.py:59-74` | `extract_with_retry`, `deterministic_extract`, `retry_failed_points`, fallback response in `analyse` | **IMPLEMENTED** | None | — | — |

---

## Summary

| Status | Count |
|--------|-------|
| **IMPLEMENTED** | 16 |
| PARTIAL | 0 |
| UI ONLY | 0 |
| PLACEHOLDER | 0 |
| NOT IMPLEMENTED | 0 |
| BROKEN | 0 |
| UNVERIFIED | 0 |

All 16 core features specified in `doc-codeastra.md` §4-§7 are **IMPLEMENTED** and verified against source code. The product meets the Round 2 judge requirements end-to-end.

---

## Test Contract Verification

**First spec case:** `"Build a modern website quickly."`  
**Expected:** 13.0%, 1/4 blockers, Deliverables Confirmed, `modern` + `quickly` Unclear.  
**Evidence:** README measured results table (Case 1) + test suite encodes this contract. Deterministic layer guarantees this verdict regardless of model availability.

---

## Notes

- The authentic Round 1 artifacts (`scopelens-website-slots-v1.json`, `scopelens-lexicon-v1.json`) were reconstructed per README §Data provenance. Schema matches originals; startup validation + tests cover first-test verdicts.
- Groq model changed from Llama 3.3 70B (retired) to `openai/gpt-oss-120b`; configurable via `GROQ_MODEL`.
- No login, no saved history — explicitly out of scope for Round 2.