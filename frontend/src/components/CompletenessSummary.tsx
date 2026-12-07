"use client";

import { AnalyzeResponse, RequestType } from "@/lib/types";
import { ArrowRightIcon, SlidersIcon, TargetIcon } from "@/components/icons";

interface CompletenessSummaryProps {
  response: AnalyzeResponse | null;
  requestType: RequestType;
  onRequestTypeChange: (t: RequestType) => void;
  disabled?: boolean;
  /** /app variant: the meter owns the score, so this card stays a compact status + next step. */
  compact?: boolean;
  /** Focus the question that closes the top open slot. */
  onAskQuestion?: (slotId: string) => void;
}

/** Score summary card (landing dashboard props panel / /app left column). */
export function CompletenessSummary({
  response,
  requestType,
  onRequestTypeChange,
  disabled = false,
  compact = false,
  onAskQuestion,
}: CompletenessSummaryProps) {
  const bars = response
    ? [
        { label: "Scope", c: response.completeness.confirmed_scope, t: response.completeness.total_scope },
        { label: "Deadline", c: response.completeness.confirmed_deadline, t: response.completeness.total_deadline },
        { label: "Content", c: response.completeness.confirmed_content, t: response.completeness.total_content },
        { label: "Style", c: response.completeness.confirmed_style, t: response.completeness.total_style },
        { label: "Budget", c: response.completeness.confirmed_budget, t: response.completeness.total_budget },
      ].filter((g) => g.t > 0)
    : [];

  return (
    <div>
      <div className="props-head">
        <span className="props-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="m4.5 12.5 4.8 4.8L19.5 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="props-title">{compact ? "Request status" : "Completeness"}</span>
      </div>      {response ? (
        <>
          {compact ? (
            <p className="props-line">
              {response.completeness.confirmed_blockers}/{response.completeness.total_blockers} blockers confirmed ·{" "}
              {response.slots.filter((s) => s.status === "Confirmed").length} of 12 slots confirmed
            </p>
          ) : (
            <>
              <div className="props-score">{response.completeness.score.toFixed(1)}%</div>
              <div className="props-score-sub">
                {response.completeness.confirmed_blockers}/{response.completeness.total_blockers} blockers confirmed ·{" "}
                {response.slots.filter((s) => s.status === "Confirmed").length} of 12 slots
              </div>
              {bars.map((g) => (
                <div className="props-bar-row" key={g.label}>
                  <div className="props-bar-head">
                    <span>{g.label}</span>
                    <span>{g.c}/{g.t}</span>
                  </div>
                  <div className="props-bar">
                    <div style={{ transform: `scaleX(${g.t ? g.c / g.t : 0})` }} />
                  </div>
                </div>
              ))}
            </>
          )}
          <div className="props-label props-label-next">
            {compact && <TargetIcon size={14} />}
            Next Step
          </div>
          <div className="props-next">
            {response.questions[0]?.text ?? "Answer the top question below to raise the score."}
          </div>
          {onAskQuestion && response.questions[0] && (
            <button
              type="button"
              className="props-next-btn pressable"
              onClick={() => onAskQuestion(response.questions[0].slot_id)}
            >
              <TargetIcon size={15} />
              Answer this question
              <ArrowRightIcon size={15} />
            </button>
          )}
        </>
      ) : (
        <p className="props-empty">
          Paste a request and analyze it — the blocker-weighted score lands here, with the single most
          important question to ask next.
        </p>
      )}
      <div className="props-label props-label-type">
        {compact && <SlidersIcon size={14} />}
        Request type
      </div>
      <select
        className="props-type"
        disabled={disabled}
        value={requestType}
        onChange={(e) => onRequestTypeChange(e.target.value as RequestType)}
        aria-label="Request type"
      >
        <option value="website">Website</option>
        <option value="app">App (Round 3 matrix)</option>
        <option value="design">Design (Round 3 matrix)</option>
      </select>
    </div>
  );
}
