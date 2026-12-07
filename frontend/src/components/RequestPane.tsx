"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Highlight } from "@/lib/types";
import { FileTextIcon, PenLineIcon, QuoteIcon } from "@/components/icons";

interface RequestPaneProps {
  requestText: string;
  onTextChange: (text: string) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  highlight: Highlight | null;
  onClearHighlight: () => void;
  examples: string[];
  /** Human labels for the example chips; full text stays in the title/aria-label. */
  exampleTitles?: string[];
  /** Pane font size in rem. */
  fontSize?: number;
}

type Mode = "edit" | "evidence";

export function RequestPane({
  requestText,
  onTextChange,
  onAnalyze,
  isAnalyzing,
  highlight,
  onClearHighlight,
  examples,
  exampleTitles,
  fontSize = 1.65,
}: RequestPaneProps) {
  const [mode, setMode] = useState<Mode>("edit");
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (highlight) setMode("evidence");
  }, [highlight]);

  useEffect(() => {
    if (mode === "evidence") {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      markRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    }
  }, [mode, highlight]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && highlight) onClearHighlight();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [highlight, onClearHighlight]);

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    let next: Mode = mode;
    if (e.key === "Home") next = "edit";
    else if (e.key === "End") next = "evidence";
    else next = mode === "edit" ? "evidence" : "edit";
    if (next === "evidence" && !highlight) return;
    e.preventDefault();
    setMode(next);
    const btns = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
    btns[next === "edit" ? 0 : 1]?.focus();
  };

  const span = useMemo(() => {
    if (!highlight) return null;
    const { quote, start, end } = highlight;
    if (start != null && end != null && requestText.slice(start, end) === quote) {
      return { start, end };
    }
    const index = requestText.toLowerCase().indexOf(quote.toLowerCase());
    return index >= 0 ? { start: index, end: index + quote.length } : null;
  }, [highlight, requestText]);

  return (
    <div className="request-pane">
      <div className="request-pane-head">
        <span className="rp-title">
          <FileTextIcon size={15} />
          {requestText.includes("Client follow-up:") ? "Request + follow-up" : "Original request"}
        </span>
        <div className="rp-tabs" role="tablist" aria-label="Request view" onKeyDown={onTabKeyDown}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "edit"}
            onClick={() => setMode("edit")}
            className="pressable"
          >
            <PenLineIcon size={13} /> Edit
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "evidence"}
            onClick={() => setMode("evidence")}
            disabled={!highlight}
            title="Click any point to see its exact quote in context"
            className="pressable"
          >
            <QuoteIcon size={13} /> Evidence
          </button>
        </div>
      </div>

      <div className="request-pane-body slim-scroll">
        {mode === "edit" ? (
          <textarea
            name="request"
            autoComplete="off"
            value={requestText}
            onChange={(event) => onTextChange(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                onAnalyze();
              }
            }}
            placeholder="Paste a request — e.g. “Build a modern website quickly.”"
            className="request-textarea"
            style={{ fontSize: `${fontSize}rem` }}
            spellCheck={false}
            aria-label="Client request"
          />
        ) : (
          <div>
            <div className="evidence-head">
              <p className="evidence-label">Evidence view</p>
              <button onClick={onClearHighlight} className="evidence-clear pressable">
                Clear highlight
              </button>
            </div>
            <pre className="evidence-view" style={{ fontSize: `${fontSize}rem` }}>
              {span ? (
                <>
                  {requestText.slice(0, span.start)}
                  <mark
                    ref={(element) => {
                      markRef.current = element;
                    }}
                  >
                    {requestText.slice(span.start, span.end)}
                  </mark>
                  {requestText.slice(span.end)}
                </>
              ) : (
                requestText
              )}
            </pre>
            {highlight && !span && (
              <p className="evidence-note warn">
                This quote could not be located in the current request text.
              </p>
            )}
            {highlight && (
              <p className="evidence-note">
                <strong>Quote:</strong> “{highlight.quote}”
                {span && (
                  <span className="evidence-span">
                    Span {span.start}–{span.end}
                  </span>
                )}
              </p>
            )}
          </div>
        )}
      </div>

      {mode === "edit" && !highlight && (
        <p className="rp-hint">Select a point on the right to see its quote in context.</p>
      )}

      <div className="rp-foot">
        <div className="rp-examples slim-scroll">
          <span className="rp-examples-label">Examples</span>
          {examples.map((example, index) => (
            <button
              key={example}
              type="button"
              onClick={() => onTextChange(example)}
              className="rp-chip pressable"
              title={example}
              aria-label={`Load example: ${example}`}
              disabled={isAnalyzing}
            >
              {exampleTitles?.[index] ?? `Example ${index + 1}`}
            </button>
          ))}
        </div>
        <span
          className="rp-count"
          data-over={requestText.length > 9000 || undefined}
          aria-label={`${requestText.length} of 10,000 characters`}
        >
          {new Intl.NumberFormat().format(requestText.length)} / {new Intl.NumberFormat().format(10000)}
        </span>
      </div>
    </div>
  );
}
