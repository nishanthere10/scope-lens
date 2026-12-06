"use client";

import { useState, useRef, useEffect } from "react";
import { ExtractedPoint } from "@/lib/types";

interface RequestPaneProps {
  requestText: string;
  onTextChange: (text: string) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  highlightedQuote: string | null;
  onHighlightQuote: (quote: string | null) => void;
  points: ExtractedPoint[];
}

export function RequestPane({
  requestText,
  onTextChange,
  onAnalyze,
  isAnalyzing,
  highlightedQuote,
  onHighlightQuote,
  points,
}: RequestPaneProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localText, setLocalText] = useState(requestText);

  useEffect(() => {
    setLocalText(requestText);
  }, [requestText]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setLocalText(newText);
    onTextChange(newText);
  };

  const handleAnalyze = () => {
    if (localText.trim().length > 0) {
      onHighlightQuote(null);
      onAnalyze();
    }
  };

  const handleTextSelect = () => {
    if (textareaRef.current) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      if (start !== end) {
        const selected = localText.substring(start, end);
        onHighlightQuote(selected);
      }
    }
  };

  const renderHighlightedText = () => {
    if (!highlightedQuote || !localText.includes(highlightedQuote)) {
      return <pre className="whitespace-pre-wrap text-gray-900 dark:text-gray-100">{localText}</pre>;
    }

    const parts = localText.split(highlightedQuote);
    return (
      <pre className="whitespace-pre-wrap text-gray-900 dark:text-gray-100">
        {parts.map((part, i) => (
          <React.Fragment key={i}>
            {part}
            {i < parts.length - 1 && (
              <mark className="highlight-quote">{highlightedQuote}</mark>
            )}
          </React.Fragment>
        ))}
      </pre>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-gray-900 dark:text-white">Original Request</h3>
          <span className="text-sm text-gray-500">{localText.length} characters</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing || localText.trim().length === 0}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isAnalyzing ? "Analyzing..." : "Analyze Request"}
          </button>
        </div>
      </div>

      {/* Text Area */}
      <div className="flex-1 p-4 overflow-auto min-h-0">
        <textarea
          ref={textareaRef}
          value={localText}
          onChange={handleChange}
          onSelect={handleTextSelect}
          onClick={handleTextSelect}
          placeholder="Paste a vague client request here... e.g., 'Build a modern website quickly.'"
          className="w-full h-full min-h-[400px] resize-none border-none outline-none bg-transparent text-gray-900 dark:text-gray-100 placeholder-gray-400 text-base leading-relaxed font-mono"
          spellCheck={false}
        />
        {highlightedQuote && (
          <div className="mt-3 p-3 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Highlighted:</strong> "{highlightedQuote}"
            </p>
            <button
              onClick={() => onHighlightQuote(null)}
              className="mt-2 text-xs text-yellow-600 dark:text-yellow-400 hover:underline"
            >
              Clear highlight
            </button>
          </div>
        )}
      </div>

      {/* Quick test buttons */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-500 mb-2">Quick tests:</p>
        <div className="flex flex-wrap gap-2">
          {[
            "Build a modern website quickly.",
            "We need a 5-page website with Home, About, Services, Contact, and Blog. Launch by March 15. Budget $10k-15k.",
            "make an app for my shop, simple, launch soon",
            "mujhe ek website chahiye jaldi, modern design ke saath",
            "Need a website by Diwali se pehle, modern and clean",
          ].map((test, i) => (
            <button
              key={i}
              onClick={() => {
                setLocalText(test);
                onTextChange(test);
              }}
              className="text-xs px-3 py-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              Test {i + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

import React from "react";