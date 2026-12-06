"use client";

import { useState } from "react";
import { BriefSection, ChecklistItem, Question } from "@/lib/types";

interface BriefEditorProps {
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
  onBriefChange: (brief: BriefSection[]) => void;
  onChecklistChange: (checklist: ChecklistItem[]) => void;
  onQuestionsChange: (questions: Question[]) => void;
}

export function BriefEditor({ 
  brief, 
  checklist, 
  questions, 
  onBriefChange, 
  onChecklistChange, 
  onQuestionsChange 
}: BriefEditorProps) {
  const [activeTab, setActiveTab] = useState<"brief" | "checklist" | "questions">("brief");

  const handleBriefChange = (index: number, field: "title" | "content", value: string) => {
    const newBrief = [...brief];
    newBrief[index] = { ...newBrief[index], [field]: value };
    onBriefChange(newBrief);
  };

  const handleChecklistChange = (index: number, field: "text" | "done", value: string | boolean) => {
    const newChecklist = [...checklist];
    newChecklist[index] = { ...newChecklist[index], [field]: value };
    onChecklistChange(newChecklist);
  };

  const handleQuestionChange = (index: number, field: "text", value: string) => {
    const newQuestions = [...questions];
    newQuestions[index] = { ...newQuestions[index], [field]: value };
    onQuestionsChange(newQuestions);
  };

  const addBriefSection = () => {
    onBriefChange([...brief, { title: "New Section", content: "" }]);
  };

  const removeBriefSection = (index: number) => {
    onBriefChange(brief.filter((_, i) => i !== index));
  };

  const addChecklistItem = () => {
    onChecklistChange([...checklist, { text: "", done: false }]);
  };

  const removeChecklistItem = (index: number) => {
    onChecklistChange(checklist.filter((_, i) => i !== index));
  };

  const addQuestion = () => {
    onQuestionsChange([...questions, { text: "", slot_id: "", rank: questions.length + 1 }]);
  };

  const removeQuestion = (index: number) => {
    onQuestionsChange(questions.filter((_, i) => i !== index));
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden flex-1 flex flex-col">
      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-700">
        {[
          { id: "brief", label: "Brief", count: brief.length },
          { id: "checklist", label: "Checklist", count: checklist.length },
          { id: "questions", label: "Questions", count: questions.length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "text-blue-600 dark:text-blue-400 border-b-2 border-blue-600"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === "brief" && (
          <div className="space-y-4">
            {brief.map((section, i) => (
              <div key={i} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) => handleBriefChange(i, "title", e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Section title"
                  />
                  <button
                    onClick={() => removeBriefSection(i)}
                    className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                    title="Remove section"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
                <textarea
                  value={section.content}
                  onChange={(e) => handleBriefChange(i, "content", e.target.value)}
                  className="w-full min-h-[100px] px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
                  placeholder="Section content (Markdown supported)"
                  spellCheck={false}
                />
              </div>
            ))}
            <button
              onClick={addBriefSection}
              className="w-full py-2 px-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-400 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              + Add Section
            </button>
          </div>
        )}

        {activeTab === "checklist" && (
          <div className="space-y-3">
            {checklist.map((item, i) => (
              <div key={i} className="flex items-center gap-3 p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(e) => handleChecklistChange(i, "done", e.target.checked)}
                  className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => handleChecklistChange(i, "text", e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Checklist item"
                />
                <button
                  onClick={() => removeChecklistItem(i)}
                  className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                  title="Remove item"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))}
            <button
              onClick={addChecklistItem}
              className="w-full py-2 px-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-400 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              + Add Item
            </button>
          </div>
        )}

        {activeTab === "questions" && (
          <div className="space-y-3">
            {questions.map((q, i) => (
              <div key={i} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Q{i + 1}</span>
                  <button
                    onClick={() => removeQuestion(i)}
                    className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                    title="Remove question"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
                <textarea
                  value={q.text}
                  onChange={(e) => handleQuestionChange(i, "text", e.target.value)}
                  className="w-full min-h-[60px] px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Question text"
                />
                <div className="mt-2 flex gap-4 text-sm text-gray-500 dark:text-gray-400">
                  <span>Slot: {q.slot_id || "—"}</span>
                  <span>Rank: {q.rank}</span>
                </div>
              </div>
            ))}
            <button
              onClick={addQuestion}
              className="w-full py-2 px-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-400 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              + Add Question
            </button>
          </div>
        )}
      </div>
    </div>
  );
}