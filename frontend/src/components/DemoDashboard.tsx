"use client";

import { AnalyzeResponse } from "@/lib/types";
import { CompletenessSummary } from "@/components/CompletenessSummary";
import { PipelineStrip } from "@/components/PipelineStrip";
import { DEFAULT_SLOTS } from "@/components/SlotSidebar";

/**
 * Frozen landing demo: a completed first test ("Build a modern website
 * quickly." → 1/12 confirmed, 13.0%). Presentation only — every control
 * is inert; the single landing button below the hero opens the real app.
 * Values mirror the deterministic backend output for that exact request.
 */
const DEMO_RESPONSE = {
  completeness: {
    score: 13.0,
    confirmed_blockers: 1,
    total_blockers: 4,
    confirmed_scope: 1,
    total_scope: 6,
    confirmed_deadline: 0,
    total_deadline: 1,
    confirmed_style: 0,
    total_style: 0,
    confirmed_content: 0,
    total_content: 4,
    confirmed_budget: 0,
    total_budget: 1,
  },
  questions: [
    {
      text: "Which pages or screens are needed, and what is the purpose of each?",
      slot_id: "pages",
      rank: 2,
    },
  ],
  slots: DEFAULT_SLOTS.map((s) =>
    s.id === "deliverables"
      ? { ...s, status: "Confirmed" as const, quote: "website" }
      : s.id === "deadline"
        ? { ...s, status: "Unclear" as const, quote: "quickly" }
        : { ...s, status: "Missing" as const },
  ),
} as unknown as AnalyzeResponse;

export function DemoDashboard() {
  return (
    <div
      className="dash-stage demo"
      role="img"
      aria-label="Preview of the ScopeLens analyzer after running the first test: Build a modern website quickly scores 13 percent, with one of twelve slots confirmed."
    >
      <div className="dash-enter" aria-hidden="true">
        <div className="dashboard">
          <aside className="dash-side">
            <div className="side-brand">ScopeLens</div>
            <div className="side-search">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
                <path d="m20 20-3.8-3.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span>Search slots…</span>
              <span className="kbd">⌘ F</span>
            </div>
            <div className="side-label">OVERVIEW</div>
            <nav className="side-nav">
              <span className="side-link active">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="6" cy="6" r="2.6" stroke="currentColor" strokeWidth="1.7" />
                  <circle cx="18" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.7" />
                  <circle cx="6" cy="18" r="2.6" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M8.3 7.2 15.5 11M8.3 16.8 15.5 13" stroke="currentColor" strokeWidth="1.7" />
                </svg>
                Analyzer
              </span>
              <span className="side-link">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 11.2 12 4l8 7.2M6.2 9.6V20h11.6V9.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                How it works
              </span>
              <span className="side-link">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="3.5" y="4" width="17" height="16" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M3.5 9.3h17M9.3 9.3V20" stroke="currentColor" strokeWidth="1.7" />
                </svg>
                Results
              </span>
              <span className="side-link">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="8.5" cy="15.5" r="4.5" stroke="currentColor" strokeWidth="1.7" />
                  <path d="m11.8 12.2 8-8M16.5 7.5l2.6 2.6M14 10l2.2 2.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Audit log
              </span>
            </nav>
            <div className="side-label">REQUEST SLOTS</div>
            <div className="slot-list slim-scroll">
              {DEMO_RESPONSE.slots.map((slot) => (
                <span key={slot.id} className="slot-row">
                  <span className="slot-dot" data-status={slot.status} />
                  <span className="slot-name">{slot.name}</span>
                  {slot.blocker && <span className="slot-blocker">BLOCKER</span>}
                </span>
              ))}
            </div>
          </aside>

          <div className="dash-main">
            <div className="dash-topbar">
              <div className="crumbs">
                <span>Projects</span>
                <span aria-hidden="true">/</span>
                <span>Client Requests</span>
                <span aria-hidden="true">/</span>
                <strong>New analysis</strong>
              </div>
              <div className="top-actions">
                <span className="verify-pill" data-state="done">
                  Quotes verified ✓ <span aria-hidden="true">✧</span>
                </span>
                <span className="health-dot" data-ready="true" />
              </div>
            </div>

            <div className="workarea">
              <div className="canvas">
                <div className="request-pane">
                  <div className="request-pane-head">
                    <span className="rp-title">Original request</span>
                    <div className="rp-tabs" role="tablist" aria-label="Request view">
                      <button type="button" role="tab" disabled aria-selected="false">
                        Edit
                      </button>
                      <button type="button" role="tab" disabled aria-selected="true" style={{ background: "#0B0B0F", color: "#fff" }}>
                        Evidence
                      </button>
                    </div>
                  </div>
                  <div className="request-pane-body slim-scroll" style={{ order: 2 }}>
                    <div className="evidence-view">
                      Build a <mark>modern</mark> website quickly.
                    </div>
                    <p className="evidence-note">
                      <span style={{ fontWeight: 500 }}>Quote:</span> “modern”
                    </p>
                  </div>
                </div>
                <PipelineStrip states={["done", "done", "done", "done"]} isAnalyzing={false} />
              </div>

              <div className="titlebar">
                <span className="back">←</span>
                <span className="doc-title">New request</span>
                <span className="draft-tag" data-verified="true">VERIFIED</span>
                <div className="titlebar-right">
                  <span className="save-status saved">⟳ Audit logged · f9b44f1e…</span>
                  <span className="v-div" />
                  <span className="btn-draft">Load example</span>
                  <span className="btn-publish">Analyze</span>
                </div>
              </div>

              <aside className="dash-props">
                <CompletenessSummary response={DEMO_RESPONSE} requestType="website" onRequestTypeChange={() => undefined} disabled />
              </aside>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
