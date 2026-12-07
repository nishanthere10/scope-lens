"use client";

import { useState } from "react";
import { Highlight, LexiconFlag } from "@/lib/types";
import { ScanTextIcon } from "@/components/icons";

interface LexiconPanelProps {
  flags: LexiconFlag[];
  hasResponse: boolean;
  onHighlight: (highlight: Highlight) => void;
}

/**
 * Spec §5.4: the vague-language detector is a first-class surface, not a
 * hidden rule. Every hit names the decision the client still has to make.
 */
export function LexiconPanel({ flags, hasResponse, onHighlight }: LexiconPanelProps) {
  return (
    <section className="lex-panel" aria-label="Vague language">
      <div className="lex-head">
        <div>
          <h2 className="lex-title">
            <ScanTextIcon size={15} />
            Vague language
          </h2>
          <p className="lex-sub">Each flag names the decision it leaves open.</p>
        </div>
        <span className="lex-count" title={hasResponse ? "Flags in this request" : "Terms in the lexicon"}>
          {hasResponse ? flags.length : "52 terms"}
        </span>
      </div>
      {!hasResponse ? (
        <p className="lex-empty">Run an analysis to see which words are too vague to build from.</p>
      ) : flags.length === 0 ? (
        <p className="lex-empty">No vague terms found — every phrase maps to a concrete decision.</p>
      ) : (
        <ul className="lex-list">
          {flags.map((flag, index) => (
            <li key={`${flag.term}-${index}`}>
              <button
                type="button"
                className="lex-row pressable"
                onClick={() =>
                  onHighlight({ quote: flag.matched_text, start: flag.start, end: flag.end })
                }
              >
                <span className="lex-term">“{flag.matched_text}”</span>
                <span className="lex-decision">{flag.decision}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
