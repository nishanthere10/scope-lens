"use client";

import { useState, useCallback } from "react";
import { AnalyzeRequest, AnalyzeResponse, ExtractedPoint, SlotResult } from "@/lib/types";
import { analyzeRequest } from "@/lib/api";
import { RequestPane } from "@/components/RequestPane";
import { PointsPanel } from "@/components/PointsPanel";
import { CompletenessMeter } from "@/components/CompletenessMeter";
import { BriefEditor } from "@/components/BriefEditor";
import { ExportBar } from "@/components/ExportBar";

export default function Home() {
  const [requestText, setRequestText] = useState("");
  const [requestType, setRequestType] = useState<AnalyzeRequest["request_type"]>("website");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);

  // Editable state
  const [brief, setBrief] = useState<AnalyzeResponse["brief"]>([]);
  const [checklist, setChecklist] = useState<AnalyzeResponse["checklist"]>([]);
  const [questions, setQuestions] = useState<AnalyzeResponse["questions"]>([]);

  const handleAnalyze = useCallback(async () => {
    if (!requestText.trim()) return;
    
    setIsAnalyzing(true);
    setError(null);
    setHighlightedQuote(null);

    try {
      const result = await analyzeRequest({
        request_text: requestText,
        request_type: requestType,
      });
      setResponse(result);
      setBrief(result.brief);
      setChecklist(result.checklist);
      setQuestions(result.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  }, [requestText, requestType]);

  const handleTextChange = (text: string) => {
    setRequestText(text);
  };

  if (!response) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
              ScopeLens
            </h1>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Paste a vague client request. Get back a verified brief, completeness score, and the exact questions that unblock the build.
            </p>
          </div>
          <RequestPane
            requestText={requestText}
            onTextChange={handleTextChange}
            onAnalyze={handleAnalyze}
            isAnalyzing={isAnalyzing}
            highlightedQuote={null}
            onHighlightQuote={() => {}}
            points={[]}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
      <header className="max-w-7xl mx-auto mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">ScopeLens</h1>
            <p className="text-gray-600 dark:text-gray-300 mt-1">
              Vague request → structured brief with evidence-linked points
            </p>
          </div>
          <div className="flex items-center gap-4">
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
            >
              <option value="website">Website</option>
              <option value="app">App (Round 3)</option>
              <option value="design">Design (Round 3)</option>
            </select>
            {response && (
              <span className="px-3 py-1 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 rounded-full text-sm">
                Analyzed
              </span>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="max-w-7xl mx-auto mb-6 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      <main className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Request Pane */}
          <div className="lg:col-span-5">
            <RequestPane
              requestText={requestText}
              onTextChange={handleTextChange}
              onAnalyze={handleAnalyze}
              isAnalyzing={isAnalyzing}
              highlightedQuote={highlightedQuote}
              onHighlightQuote={setHighlightedQuote}
              points={response.points}
            />
          </div>

          {/* Right: Points + Brief */}
          <div className="lg:col-span-7 space-y-4">
            {/* Completeness Meter */}
            <CompletenessMeter completeness={response.completeness} />

            {/* Points Panel */}
            <PointsPanel
              slots={response.slots}
              onHighlightQuote={setHighlightedQuote}
              highlightedQuote={highlightedQuote}
            />

            {/* Brief Editor */}
            <BriefEditor
              brief={brief}
              checklist={checklist}
              questions={questions}
              onBriefChange={setBrief}
              onChecklistChange={setChecklist}
              onQuestionsChange={setQuestions}
            />

            {/* Export Bar */}
            <ExportBar
              brief={brief}
              checklist={checklist}
              questions={questions}
              requestText={requestText}
              completeness={response.completeness}
              slots={response.slots}
              lexiconFlags={response.lexicon_flags}
            />
          </div>
        </div>
      </main>
    </div>
  );
}