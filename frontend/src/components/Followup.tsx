"use client";

import { useState } from "react";
import { FollowupDiff } from "@/lib/diff";
import { ArrowRightIcon, MessageQuestionIcon, PlusIcon } from "@/components/icons";

const MAX_REQUEST = 10_000;
const MARKER = "\n\nClient follow-up:\n";

interface FollowupComposerProps {
  requestText: string;
  disabled?: boolean;
  diff: FollowupDiff | null;
  onMerge: (answers: string) => Promise<unknown>;
}

/**
 * Spec §5.6: paste the client's answers, merge them into the working text,
 * re-run the same /analyse endpoint. The diff is computed from the previous
 * response and the new one; nothing is stored.
 */
export function FollowupComposer({ requestText, disabled = false, diff, onMerge }: FollowupComposerProps) {
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState("");
  const [busy, setBusy] = useState(false);
  const budget = Math.max(0, MAX_REQUEST - requestText.length - MARKER.length);

  const submit = async () => {
    if (!answers.trim() || busy || disabled) return;
    setBusy(true);
    try {
      await onMerge(answers);
      setAnswers("");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="followup-panel" aria-label="Merge client follow-up">
      <div className="followup-head">
        <div>
          <h3 className="followup-title">
            <MessageQuestionIcon size={16} />
            Client replied?
          </h3>
          <p className="followup-sub">
            Paste their answers. ScopeLens re-runs the same pipeline and shows exactly what changed.
          </p>
        </div>
        {diff && <span className="followup-badge">Merged</span>}
      </div>

      {!open ? (
        <button
          type="button"
          className="followup-open pressable"
          onClick={() => setOpen(true)}
          disabled={disabled}
        >
          <MessageQuestionIcon size={15} />
          {diff ? "Add another follow-up" : "Merge a follow-up"}
          {diff ? <PlusIcon size={15} /> : <ArrowRightIcon size={15} />}
        </button>
      ) : (
        <div className="followup-form">
          <label className="followup-label" htmlFor="followup-answers">
            Client answers
          </label>
          <textarea
            id="followup-answers"
            name="followup-answers"
            className="fm-input followup-input"
            value={answers}
            onChange={(event) => setAnswers(event.target.value)}
            maxLength={budget}
            placeholder={'e.g. "Home, Menu and Contact pages. Launch by March 15. Budget $10k."'}
            rows={4}
          />
          <div className="followup-actions">
            <span className="followup-count">
              {answers.length}/{budget}
            </span>
            <button type="button" className="followup-cancel pressable" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-publish pressable"
              onClick={() => void submit()}
              disabled={!answers.trim() || busy || disabled}
            >
              {busy ? "Merging…" : "Merge answers"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

interface FollowupDiffPanelProps {
  diff: FollowupDiff;
  onDismiss: () => void;
  /** Overridden when the diff is a version comparison rather than a merge. */
  title?: string;
  ariaLabel?: string;
  emptyMessage?: string;
  dismissLabel?: string;
}

/** Change log for the merge: slot verdicts that flipped, plus what is still open. */
export function FollowupDiffPanel({
  diff,
  onDismiss,
  title = "Follow-up merged",
  ariaLabel = "Follow-up changes",
  emptyMessage = "No slot verdict changed — the answers were already covered.",
  dismissLabel = "Dismiss follow-up changes",
}: FollowupDiffPanelProps) {
  const openBlockers = diff.stillOpen.filter((slot) => slot.blocker);
  return (
    <section className="panel diff-panel" aria-label={ariaLabel} aria-live="polite">
      <div className="panel-head">
        <div>
          <h3>{title}</h3>
          <p className="panel-sub">
            {diff.changes.length === 0
              ? emptyMessage
              : `${diff.changes.length} slot${diff.changes.length === 1 ? "" : "s"} changed · ${diff.confirmedDelta >= 0 ? "+" : ""}${diff.confirmedDelta} confirmed · ${openBlockers.length} blocker${openBlockers.length === 1 ? "" : "s"} still open`}
          </p>
        </div>
        <button type="button" className="diff-dismiss pressable" onClick={onDismiss} aria-label={dismissLabel}>
          ✕
        </button>
      </div>

      {diff.changes.length > 0 && (
        <ul className="diff-list">
          {diff.changes.map((change) => (
            <li key={change.id} className="diff-change">
              <span className="diff-name">{change.name}</span>
              <span className="diff-before">{change.before}</span>
              <span className="diff-arrow" aria-hidden="true">→</span>
              <span className={`diff-after ${change.after === "Confirmed" ? "good" : "neutral"}`}>
                {change.after}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="diff-open">
        <span className="diff-open-label">Still open</span>
        {diff.stillOpen.length === 0 ? (
          <span className="diff-open-done">Every slot is confirmed.</span>
        ) : (
          <span className="diff-open-list">
            {diff.stillOpen.slice(0, 8).map((slot) => (
              <span key={slot.id} className={`diff-chip${slot.blocker ? " blocker" : ""}`}>
                {slot.name}
              </span>
            ))}
            {diff.stillOpen.length > 8 && (
              <span className="diff-chip more">+{diff.stillOpen.length - 8} more</span>
            )}
          </span>
        )}
      </div>
    </section>
  );
}
