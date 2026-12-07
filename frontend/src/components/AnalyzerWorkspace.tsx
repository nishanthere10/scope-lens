"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ClipboardPasteIcon,
  FileTextIcon,
  GaugeIcon,
  MessageQuestionIcon,
  RedoIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UndoIcon,
  ZapIcon,
} from "@/components/icons";
import { EXAMPLES, EXAMPLE_TITLES, FIRST_TEST } from "@/lib/examples";
import { useAnalyzer } from "@/lib/useAnalyzer";
import { AuditDialog } from "@/components/AuditDialog";
import { CompletenessMeter } from "@/components/CompletenessMeter";
import { BriefEditor, QuestionFocus } from "@/components/BriefEditor";
import { ExportBar } from "@/components/ExportBar";
import { FollowupComposer, FollowupDiffPanel } from "@/components/Followup";
import { LexiconPanel } from "@/components/LexiconPanel";
import { PointsPanel } from "@/components/PointsPanel";
import { PipelineStrip } from "@/components/PipelineStrip";
import { RequestPane } from "@/components/RequestPane";
import { LensLogo } from "@/components/LensLogo";
import { SlotSidebar, DEFAULT_SLOTS, SidebarSlot, WorkspaceSection } from "@/components/SlotSidebar";
import { CompletenessSummary } from "@/components/CompletenessSummary";

export function AnalyzerWorkspace() {
  const analyzer = useAnalyzer();
  const [slotQuery, setSlotQuery] = useState("");
  const [resultsView, setResultsView] = useState<"review" | "brief">("review");
  const [section, setSection] = useState<WorkspaceSection>("analyzer");
  const [questionFocus, setQuestionFocus] = useState<QuestionFocus | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const leftRef = useRef<HTMLDivElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const bootedRef = useRef(false);

  const scrollTo = useCallback((el: HTMLElement | null, block: ScrollLogicalPosition = "start") => {
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block });
  }, []);

  const scrollResultsTop = useCallback(() => {
    const container = resultsRef.current;
    if (!container) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }, []);

  /**
   * A fresh result set lands at the top of both columns. Without this the
   * browser scroll-anchors to the newly inserted cards and the request pane
   * (left) and the completeness score (right) end up above the fold.
   */
  const resetColumns = useCallback(() => {
    if (leftRef.current) leftRef.current.scrollTop = 0;
    if (resultsRef.current) resultsRef.current.scrollTop = 0;
  }, []);

  const focusPane = useCallback(() => {
    scrollTo(paneRef.current, "nearest");
    window.setTimeout(() => {
      document.querySelector<HTMLTextAreaElement>(".request-textarea")?.focus({ preventScroll: true });
    }, 60);
  }, [scrollTo]);

  const handleAnalyze = useCallback(
    async (textOverride?: string) => {
      const result = await analyzer.analyze(textOverride);
      if (result) window.setTimeout(() => scrollResultsTop(), 60);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analyzer.analyze, scrollResultsTop],
  );

  const handleFollowup = useCallback(
    async (answers: string) => {
      const result = await analyzer.analyzeFollowup(answers);
      if (result) window.setTimeout(() => scrollResultsTop(), 60);
      return result;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analyzer.analyzeFollowup, scrollResultsTop],
  );

  // Results view is URL state (?view=review|brief) so a results pane can be
  // deep-linked and survives reloads; the BriefEditor syncs its own ?tab=.
  const selectResultsView = useCallback((view: "review" | "brief") => {
    setResultsView(view);
    setSection("results");
    const url = new URL(window.location.href);
    url.searchParams.set("view", view);
    window.history.replaceState(null, "", url.toString());
  }, []);

  /**
   * Sidebar navigation. "Results" behaves like a sub-route of the workspace:
   * the panel switches in place (the analysis lives in memory — a hard
   * navigation would drop it and force a second analysis) while the URL is
   * kept in sync, so the view stays shareable and bookmarkable.
   */
  const navigate = useCallback(
    (target: WorkspaceSection) => {
      if (target === "results") {
        selectResultsView(resultsView);
        window.setTimeout(() => scrollResultsTop(), 40);
        return;
      }
      setSection("analyzer");
      const url = new URL(window.location.href);
      url.searchParams.delete("view");
      window.history.replaceState(null, "", url.toString());
      focusPane();
    },
    [focusPane, resultsView, scrollResultsTop, selectResultsView],
  );

  const askQuestion = useCallback(
    (slotId: string) => {
      selectResultsView("brief");
      setQuestionFocus({ slotId, nonce: Date.now() });
    },
    [selectResultsView],
  );

  const slotNames = Object.fromEntries(
    (analyzer.response?.slots ?? DEFAULT_SLOTS).map((slot) => [slot.id, slot.name]),
  ) as Record<string, string>;

  // Deep links: /app?text=...&run=first — read once, then clean the URL.
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const text = params.get("text");
    const run = params.get("run");
    const view = params.get("view");
    if (view === "brief" || view === "review") {
      setResultsView(view);
      setSection("results");
    }
    if (run === "first") {
      void handleAnalyze(FIRST_TEST);
    } else if (text) {
      analyzer.loadExample(text);
    }
    if (text || run) {
      const next = new URLSearchParams();
      if (view === "brief" || view === "review") next.set("view", view);
      const qs = next.toString();
      window.history.replaceState(
        null,
        "",
        qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ⌘F focuses slot search instead of the browser find bar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        document.getElementById("slot-search")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A new result set replaces both columns: park them at the top so the
  // request pane and the completeness score are the first things in view.
  useEffect(() => {
    if (!analyzer.response) return;
    resetColumns();
  }, [analyzer.response, resetColumns]);

  // Warn before leaving with unsaved brief edits.
  const dirty =
    !!analyzer.response &&
    JSON.stringify({ b: analyzer.brief, c: analyzer.checklist, q: analyzer.questions }) !==
      JSON.stringify({ b: analyzer.response.brief, c: analyzer.response.checklist, q: analyzer.response.questions });
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  const verifyState = analyzer.isAnalyzing ? "running" : analyzer.response ? "done" : "idle";
  const elapsedSeconds = Math.floor(analyzer.elapsedMs / 1000);
  const verifyLabel = analyzer.isAnalyzing
    ? elapsedSeconds >= 1
      ? `Verifying… ${elapsedSeconds}s`
      : "Verifying…"
    : analyzer.response
      ? "Quotes verified ✓"
      : "Ready to verify";

  const onSlotSelect = (slot: SidebarSlot) => {
    if (slot.quote) {
      analyzer.setHighlight({
        quote: slot.quote,
        start: slot.quote_start ?? null,
        end: slot.quote_end ?? null,
      });
      scrollTo(paneRef.current, "nearest");
      return;
    }
    // Missing / Unclear slots without a quote jump to the question that closes
    // them; before analysis the rows are inert instead of looking broken.
    if (slot.status) askQuestion(slot.id);
  };

  const toolbarTitle = analyzer.requestText.includes("Client follow-up:")
    ? "Request + follow-up"
    : analyzer.response
      ? "Scope review"
      : "New request";

  return (
    <MotionConfig reducedMotion="user">
    <div className="app-shell">
      <h1 className="sr-only">ScopeLens analyzer</h1>

      <header className="app-header">
        <nav className="nav" aria-label="App">
          <a className="brand" href="/" aria-label="ScopeLens — back to site">
            <span className="brand-disc" aria-hidden="true">
              <LensLogo />
            </span>
            <span className="brand-name">ScopeLens</span>
          </a>
          <a className="app-back pressable" href="/">
            <ArrowLeftIcon size={16} />
            Back to site
          </a>
          <div className="nav-actions">
            <span className="verify-pill" data-state={verifyState} role="status" aria-live="polite">
              {verifyLabel} <SparklesIcon size={13} />
            </span>
          </div>
        </nav>
      </header>

      <div className="app-body" id="main">
        <SlotSidebar
          slots={(analyzer.response?.slots ?? DEFAULT_SLOTS) as SidebarSlot[]}
          query={slotQuery}
          onQueryChange={setSlotQuery}
          onSlotSelect={onSlotSelect}
          section={section}
          onNavigate={navigate}
        />

        <div className="app-main">
          <div className="dash-topbar">
            <div className="tb-left">
              <span className="tb-title">{toolbarTitle}</span>
              <span className="draft-tag" data-verified={analyzer.response ? "true" : undefined}>
                {analyzer.response ? "VERIFIED" : "DRAFT"}
              </span>
            </div>
            <div className="tb-right">
              {analyzer.isAnalyzing ? (
                <span className="save-status saving" role="status" aria-live="polite">
                  {elapsedSeconds >= 1
                    ? `Verifying quotes… ${elapsedSeconds}s`
                    : "Verifying quotes…"}
                </span>
              ) : analyzer.response ? (
                <button
                  type="button"
                  className="save-status saved audit-btn pressable"
                  onClick={() => setAuditOpen(true)}
                  title={`Audit id ${analyzer.response.audit_id}`}
                >
                  <ShieldCheckIcon size={15} /> Audit logged
                </button>
              ) : (
                <span className="save-status">Ready</span>
              )}
              <div className="toolbar-pill" aria-label="Undo and redo edits">
                <button type="button" className="pressable" onClick={analyzer.undoEdit} disabled={!analyzer.canUndo} aria-label="Undo edit">
                  <UndoIcon size={16} />
                </button>
                <button type="button" className="pressable" onClick={analyzer.redoEdit} disabled={!analyzer.canRedo} aria-label="Redo edit">
                  <RedoIcon size={16} />
                </button>
              </div>
              <button
                type="button"
                className="btn-publish pressable"
                onClick={() => {
                  if (!analyzer.requestText.trim()) {
                    focusPane();
                    return;
                  }
                  void handleAnalyze();
                }}
                disabled={analyzer.isAnalyzing}
                title="Analyze (⌘↵ in the request box)"
              >
                <ZapIcon size={16} />
                {analyzer.isAnalyzing ? "Analyzing…" : "Analyze"}
              </button>
            </div>
          </div>

          <div className="app-workarea">
            <div className="app-left slim-scroll" ref={leftRef}>
              <div ref={paneRef} className="app-pane-wrap">
                <RequestPane
                  requestText={analyzer.requestText}
                  onTextChange={analyzer.setRequestText}
                  onAnalyze={() => void handleAnalyze()}
                  isAnalyzing={analyzer.isAnalyzing}
                  highlight={analyzer.highlight}
                  onClearHighlight={() => analyzer.setHighlight(null)}
                  examples={EXAMPLES}
                  exampleTitles={EXAMPLE_TITLES}
                />
              </div>

              <PipelineStrip
                states={[0, 1, 2, 3].map((i) => analyzer.pipeState(i))}
                isAnalyzing={analyzer.isAnalyzing}
              />

              <section className="app-summary" aria-label="Completeness summary">
                <CompletenessSummary
                  response={analyzer.response}
                  requestType={analyzer.requestType}
                  onRequestTypeChange={analyzer.setRequestType}
                  onAskQuestion={askQuestion}
                  compact
                />
              </section>

              <LexiconPanel
                flags={analyzer.response?.lexicon_flags ?? []}
                hasResponse={!!analyzer.response}
                onHighlight={(h) => {
                  analyzer.setHighlight(h);
                  scrollTo(paneRef.current, "nearest");
                }}
              />

              {analyzer.response && (
                <FollowupComposer
                  requestText={analyzer.requestText}
                  disabled={analyzer.isAnalyzing}
                  diff={analyzer.followupDiff}
                  onMerge={handleFollowup}
                />
              )}
            </div>

            <div className="app-right slim-scroll" ref={resultsRef} aria-busy={analyzer.isAnalyzing}>
              <div className="app-results" id="results">
                <h2 className="sr-only">Results</h2>
                {analyzer.error && (
                  <div className="banner banner-error" role="alert">
                    <span>{analyzer.error}</span>
                    <button type="button" className="pressable" onClick={() => void handleAnalyze()}>
                      Retry
                    </button>
                  </div>
                )}
                {analyzer.response?.note && (
                  <div className="banner banner-note" role="note">
                    {analyzer.response.note}
                  </div>
                )}
                {analyzer.stale && (
                  <div className="banner banner-stale" role="status">
                    <span>The request changed since the last analysis. Re-analyze to refresh these results.</span>
                    <button type="button" className="pressable" onClick={() => void handleAnalyze()}>
                      Re-analyze
                    </button>
                  </div>
                )}

                {analyzer.isAnalyzing && !analyzer.response ? (
                  <div className="loading-state" role="status" aria-label="Analyzing">
                    <div className="loading-head">
                      <span className="loading-spinner" aria-hidden="true" />
                      <span>Extracting and verifying quotes…</span>
                      <span className="loading-time">{elapsedSeconds}s</span>
                    </div>
                    <p className="loading-sub">
                      {analyzer.elapsedMs >= 8000
                        ? "The free-tier API can be slow on a cold start — still working."
                        : "Every quote is checked against your text before it is shown."}
                    </p>
                    <div className="skel skel-lg" />
                    <div className="skel skel-md" />
                    <div className="skel skel-md" />
                    <div className="skel skel-sm" />
                  </div>
                ) : analyzer.response ? (
                  <div className="results-fade" style={{ opacity: analyzer.isAnalyzing ? 0.45 : 1 }}>
                    {analyzer.followupDiff && (
                      <FollowupDiffPanel diff={analyzer.followupDiff} onDismiss={analyzer.dismissFollowup} />
                    )}
                    <CompletenessMeter completeness={analyzer.response.completeness} />

                    <div className="results-tabs" role="tablist" aria-label="Results view">
                      <button
                        type="button"
                        role="tab"
                        id="results-tab-review"
                        aria-selected={resultsView === "review"}
                        aria-controls="results-panel-review"
                        className={`results-tab pressable${resultsView === "review" ? " active" : ""}`}
                        onClick={() => selectResultsView("review")}
                      >
                        {resultsView === "review" && (
                          <motion.span
                            layoutId="results-tab-pill"
                            className="results-tab-pill"
                            transition={{ type: "spring", stiffness: 500, damping: 42 }}
                          />
                        )}
                        <span className="results-tab-label">
                          <GaugeIcon size={15} /> Review <span className="results-count">{analyzer.response.slots.length}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        id="results-tab-brief"
                        aria-selected={resultsView === "brief"}
                        aria-controls="results-panel-brief"
                        className={`results-tab pressable${resultsView === "brief" ? " active" : ""}`}
                        onClick={() => selectResultsView("brief")}
                      >
                        {resultsView === "brief" && (
                          <motion.span
                            layoutId="results-tab-pill"
                            className="results-tab-pill"
                            transition={{ type: "spring", stiffness: 500, damping: 42 }}
                          />
                        )}
                        <span className="results-tab-label">
                          <FileTextIcon size={15} /> Brief &amp; export{" "}
                          <span className="results-count">
                            {analyzer.brief.length}/{analyzer.checklist.length}/{analyzer.questions.length}
                          </span>
                        </span>
                      </button>
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      {resultsView === "review" ? (
                        <motion.div
                          key="review"
                          id="results-panel-review"
                          role="tabpanel"
                          aria-labelledby="results-tab-review"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        >
                        <PointsPanel
                          slots={analyzer.response.slots}
                          points={analyzer.response.points}
                          onHighlight={(h) => {
                            analyzer.setHighlight(h);
                            if (h) scrollTo(paneRef.current, "nearest");
                          }}
                          onAskQuestion={askQuestion}
                          highlightedQuote={analyzer.highlight?.quote ?? null}
                        />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="brief"
                          id="results-panel-brief"
                          role="tabpanel"
                          aria-labelledby="results-tab-brief"
                          className="results-brief-view"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        >
                        {/* Unmounted while Review is active; analyzer.brief/checklist/questions
                            hold the content, only local tab/edit state resets. */}
                        <BriefEditor
                          brief={analyzer.brief}
                          checklist={analyzer.checklist}
                          questions={analyzer.questions}
                          slotNames={slotNames}
                          focusQuestion={questionFocus}
                          onBriefChange={(b) =>
                            analyzer.pushEdit({ brief: b, checklist: analyzer.checklist, questions: analyzer.questions })
                          }
                          onChecklistChange={(c) =>
                            analyzer.pushEdit({ brief: analyzer.brief, checklist: c, questions: analyzer.questions })
                          }
                          onQuestionsChange={(q) =>
                            analyzer.pushEdit({ brief: analyzer.brief, checklist: analyzer.checklist, questions: q })
                          }
                        />
                        <ExportBar
                          response={analyzer.response}
                          brief={analyzer.brief}
                          checklist={analyzer.checklist}
                          questions={analyzer.questions}
                          requestText={analyzer.requestText}
                          requestType={analyzer.requestType}
                          followupDiff={analyzer.followupDiff}
                        />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <section className="panel" aria-label="No analysis yet">
                    <div className="panel-body empty-body">
                      <h2 className="empty-title serif">Paste a vague request. Get a verified brief.</h2>
                      <p className="empty-text">
                        ScopeLens separates what the client actually said from what is still
                        open — then drafts the brief and the questions that unblock the build.
                      </p>
                      <div className="empty-steps">
                        <div className="empty-step">
                          <span className="empty-step-ic" aria-hidden="true">
                            <ClipboardPasteIcon size={18} />
                          </span>
                          <div>
                            <strong>Paste any wording</strong>
                            <span>“modern”, “quickly”, “jaldi” — vagueness is the input, not an error.</span>
                          </div>
                        </div>
                        <div className="empty-step">
                          <span className="empty-step-ic" aria-hidden="true">
                            <ZapIcon size={18} />
                          </span>
                          <div>
                            <strong>Analyze in one click</strong>
                            <span>Every quote is checked against the request before it is shown.</span>
                          </div>
                        </div>
                        <div className="empty-step">
                          <span className="empty-step-ic" aria-hidden="true">
                            <MessageQuestionIcon size={18} />
                          </span>
                          <div>
                            <strong>Answer, then export</strong>
                            <span>Reply to the ranked questions and copy the brief to send.</span>
                          </div>
                        </div>
                      </div>
                      <div className="empty-actions">
                        <button
                          type="button"
                          className="btn-copy pressable ink"
                          onClick={() => void handleAnalyze(FIRST_TEST)}
                        >
                          <ZapIcon size={15} /> Run the first test
                        </button>
                        <button
                          type="button"
                          className="btn-copy pressable blue"
                          onClick={() => {
                            analyzer.loadExample(EXAMPLES[1]);
                            focusPane();
                          }}
                        >
                          Try a detailed example <ArrowRightIcon size={15} />
                        </button>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {analyzer.response && (
        <AuditDialog
          open={auditOpen}
          auditId={analyzer.response.audit_id}
          onClose={() => setAuditOpen(false)}
        />
      )}
    </div>
    </MotionConfig>
  );
}
