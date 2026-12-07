"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeRequest, checkHealth } from "@/lib/api";
import {
  AnalyzeResponse,
  BriefSection,
  ChecklistItem,
  Highlight,
  PointStatus,
  Question,
  RequestType,
  SlotResult,
} from "@/lib/types";

/** Minimum time the analyzing state stays visible, so the pipeline reads as work. */
const ANALYZE_MIN_MS = 2000;

export type Triple = {
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
};

export type SlotChange = {
  id: string;
  name: string;
  before: PointStatus;
  after: PointStatus;
};

export type FollowupDiff = {
  answers: string;
  changes: SlotChange[];
  stillOpen: { id: string; name: string; blocker: boolean }[];
  confirmedDelta: number;
};

function buildDiff(before: SlotResult[], after: SlotResult[], answers: string): FollowupDiff {
  const previous = new Map(before.map((slot) => [slot.id, slot]));
  const changes: SlotChange[] = [];
  after.forEach((slot) => {
    const prev = previous.get(slot.id);
    if (prev && prev.status !== slot.status) {
      changes.push({ id: slot.id, name: slot.name, before: prev.status, after: slot.status });
    }
  });
  const confirmed = (slots: SlotResult[]) => slots.filter((s) => s.status === "Confirmed").length;
  return {
    answers,
    changes,
    stillOpen: after
      .filter((slot) => slot.status !== "Confirmed")
      .sort((a, b) => Number(b.blocker) - Number(a.blocker) || a.rank - b.rank)
      .map((slot) => ({ id: slot.id, name: slot.name, blocker: slot.blocker })),
    confirmedDelta: confirmed(after) - confirmed(before),
  };
}

/**
 * Container hook for the ScopeLens analyzer (used by the /app workspace).
 * Owns request text/type, the analysis lifecycle, the last response, the
 * editable brief/checklist/questions with undo-redo history, and highlight.
 * Presentation components receive state + actions as props.
 */
export function useAnalyzer() {
  const [requestText, setRequestText] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("website");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [analyzedText, setAnalyzedText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [apiReady, setApiReady] = useState<boolean | null>(null);
  const [pipeTick, setPipeTick] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [followupDiff, setFollowupDiff] = useState<FollowupDiff | null>(null);

  const [brief, setBrief] = useState<BriefSection[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [past, setPast] = useState<Triple[]>([]);
  const [future, setFuture] = useState<Triple[]>([]);
  const tripleRef = useRef<Triple>({ brief, checklist, questions });
  tripleRef.current = { brief, checklist, questions };

  useEffect(() => {
    let cancelled = false;
    const warm = async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const ok = await checkHealth();
        if (cancelled) return;
        setApiReady(ok);
        if (ok) return;
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    };
    warm();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAnalyzing) return;
    const id = window.setInterval(() => setPipeTick((t) => t + 1), 650);
    return () => window.clearInterval(id);
  }, [isAnalyzing]);

  // Visible clock: a 4–20s wait needs a sign of life, not a static skeleton.
  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedMs(0);
      return;
    }
    const started = Date.now();
    setElapsedMs(0);
    const id = window.setInterval(() => setElapsedMs(Date.now() - started), 200);
    return () => window.clearInterval(id);
  }, [isAnalyzing]);

  const runAnalysis = useCallback(
    async (text: string): Promise<AnalyzeResponse | null> => {
      if (!text.trim()) return null;
      setRequestText(text);
      setIsAnalyzing(true);
      setError(null);
      setHighlight(null);
      setPipeTick(0);
      const startedAt = Date.now();
      try {
        const result = await analyzeRequest({ request_text: text, request_type: requestType });
        const remaining = ANALYZE_MIN_MS - (Date.now() - startedAt);
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
        setResponse(result);
        setAnalyzedText(text);
        setBrief(result.brief);
        setChecklist(result.checklist);
        setQuestions(result.questions);
        setPast([]);
        setFuture([]);
        setApiReady(true);
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Analysis failed. Is the API awake?");
        return null;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [requestType],
  );

  const analyze = useCallback(
    async (textOverride?: string): Promise<AnalyzeResponse | null> => {
      setFollowupDiff(null);
      return runAnalysis(textOverride ?? requestText);
    },
    [requestText, runAnalysis],
  );

  /**
   * Spec §5.6: paste the client's answers, merge them into the working text,
   * re-run the same /analyse endpoint, and diff the slot verdicts. No new
   * endpoint and no stored history — the answers are just appended text.
   */
  const analyzeFollowup = useCallback(
    async (answers: string): Promise<AnalyzeResponse | null> => {
      const trimmed = answers.trim();
      if (!trimmed || !response) return null;
      const before = response.slots;
      const combined = `${requestText.trimEnd()}\n\nClient follow-up:\n${trimmed}`;
      setFollowupDiff(null);
      const result = await runAnalysis(combined);
      if (result) setFollowupDiff(buildDiff(before, result.slots, trimmed));
      return result;
    },
    [requestText, response, runAnalysis],
  );

  const loadExample = useCallback((text: string) => {
    setRequestText(text);
    setHighlight(null);
    setFollowupDiff(null);
  }, []);

  const applyTriple = useCallback((t: Triple) => {
    setBrief(t.brief);
    setChecklist(t.checklist);
    setQuestions(t.questions);
  }, []);

  const lastPushRef = useRef(0);

  const pushEdit = useCallback(
    (next: Triple) => {
      // Coalesce typing bursts: editor onChange fires per keystroke, and a
      // 30-entry history must survive more than one sentence. Pushes within
      // 1200ms of the previous one extend the same undo step.
      const now = Date.now();
      if (now - lastPushRef.current > 1200) {
        setPast((p) => [...p.slice(-29), tripleRef.current]);
      }
      lastPushRef.current = now;
      setFuture([]);
      applyTriple(next);
    },
    [applyTriple],
  );

  const undoEdit = useCallback(() => {
    setPast((p) => {
      if (!p.length) return p;
      const prev = p[p.length - 1];
      setFuture((f) => [tripleRef.current, ...f]);
      applyTriple(prev);
      return p.slice(0, -1);
    });
  }, [applyTriple]);

  const redoEdit = useCallback(() => {
    setFuture((f) => {
      if (!f.length) return f;
      const next = f[0];
      setPast((p) => [...p, tripleRef.current]);
      applyTriple(next);
      return f.slice(1);
    });
  }, [applyTriple]);

  const stale = response !== null && analyzedText !== requestText;

  /** Pipeline stage per node: pending → running (sequential tick) → done. */
  const pipeState = (i: number): "pending" | "running" | "done" => {
    if (isAnalyzing) {
      const stage = Math.min(3, pipeTick);
      return i < stage ? "done" : i === stage ? "running" : "pending";
    }
    return response ? "done" : "pending";
  };

  return {
    // request + lifecycle
    requestText,
    setRequestText,
    requestType,
    setRequestType,
    isAnalyzing,
    elapsedMs,
    response,
    error,
    apiReady,
    stale,
    pipeState,
    analyze,
    analyzeFollowup,
    loadExample,
    // follow-up merge (§5.6)
    followupDiff,
    dismissFollowup: () => setFollowupDiff(null),
    // highlight
    highlight,
    setHighlight,
    // editable outputs
    brief,
    checklist,
    questions,
    pushEdit,
    undoEdit,
    redoEdit,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  };
}
