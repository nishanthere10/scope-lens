"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { BriefSection, ChecklistItem, Question } from "@/lib/types";
import {
  FileTextIcon,
  ListChecksIcon,
  MessageQuestionIcon,
  PenLineIcon,
  TrashIcon,
} from "@/components/icons";

export type QuestionFocus = { slotId: string; nonce: number };

interface BriefEditorProps {
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
  slotNames?: Record<string, string>;
  focusQuestion?: QuestionFocus | null;
  onBriefChange: (brief: BriefSection[]) => void;
  onChecklistChange: (checklist: ChecklistItem[]) => void;
  onQuestionsChange: (questions: Question[]) => void;
}

/** Wrapping textarea that grows to its content — checklist items are full questions. */
function AutoGrowTextarea({
  value,
  onChange,
  className = "",
  ...rest
}: {
  value: string;
  onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  className?: string;
} & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={onChange}
      className={`${className} auto-grow`.trim()}
      {...rest}
    />
  );
}


type ContentBlock = { type: "li" | "p"; text: string };

function parseContent(content: string): ContentBlock[] {
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const bullet = /^[-*•]\s+/.test(line);
      return {
        type: bullet ? ("li" as const) : ("p" as const),
        text: line.replace(/^[-*•]\s+/, "").replace(/\*\*/g, ""),
      };
    });
}

/** Premium reading view: deliverables as proper bullets, raw text only via Edit. */
function BriefPreview({ content }: { content: string }) {
  const blocks = parseContent(content);
  const nodes: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    const items = list;
    list = [];
    nodes.push(
      <ul key={`ul-${nodes.length}`} className="ed-bullets">
        {items.map((item, j) => (
          <li key={j}>{item}</li>
        ))}
      </ul>,
    );
  };
  blocks.forEach((block, j) => {
    if (block.type === "li") {
      list.push(block.text);
    } else {
      flush();
      nodes.push(
        <p key={`p-${j}`} className="ed-para">
          {block.text}
        </p>,
      );
    }
  });
  flush();
  return <>{nodes}</>;
}

export function BriefEditor({
  brief,
  checklist,
  questions,
  slotNames = {},
  focusQuestion = null,
  onBriefChange,
  onChecklistChange,
  onQuestionsChange,
}: BriefEditorProps) {
  const [activeTab, setActiveTab] = useState<"brief" | "checklist" | "questions">("brief");
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [editingBrief, setEditingBrief] = useState<Record<number, boolean>>({});

  const toggleBriefEdit = (index: number) =>
    setEditingBrief((prev) => ({ ...prev, [index]: !prev[index] }));

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "brief" || t === "checklist" || t === "questions") setActiveTab(t);
  }, []);

  // A Missing point can ask for the exact question that closes it. Switch to
  // the questions tab, scroll that row into view, and focus its textarea.
  useEffect(() => {
    if (!focusQuestion) return;
    setActiveTab("questions");
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "questions");
    window.history.replaceState(null, "", url.toString());
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      const row = document.getElementById(`question-${focusQuestion.slotId}`);
      row?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      row?.querySelector("textarea")?.focus({ preventScroll: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusQuestion]);

  const selectTab = (id: "brief" | "checklist" | "questions") => {
    setActiveTab(id);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", id);
    window.history.replaceState(null, "", url.toString());
  };

  const removeWithConfirm = (key: string, fn: () => void) => {
    if (confirmKey !== key) {
      setConfirmKey(key);
      window.setTimeout(() => setConfirmKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmKey(null);
    fn();
  };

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
    setEditingBrief((prev) => ({ ...prev, [brief.length]: true }));
  };
  const removeBriefSection = (index: number) => onBriefChange(brief.filter((_, i) => i !== index));
  const addChecklistItem = () => onChecklistChange([...checklist, { text: "", done: false }]);
  const removeChecklistItem = (index: number) => onChecklistChange(checklist.filter((_, i) => i !== index));
  const addQuestion = () =>
    onQuestionsChange([...questions, { text: "", slot_id: "", rank: questions.length + 1 }]);
  const removeQuestion = (index: number) => onQuestionsChange(questions.filter((_, i) => i !== index));

  const tabs: { id: "brief" | "checklist" | "questions"; label: string; count: number; Icon: ComponentType<{ size?: number }> }[] = [
    { id: "brief", label: "Brief", count: brief.length, Icon: FileTextIcon },
    { id: "checklist", label: "Checklist", count: checklist.length, Icon: ListChecksIcon },
    { id: "questions", label: "Questions", count: questions.length, Icon: MessageQuestionIcon },
  ];

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const ids = tabs.map((t) => t.id);
    const current = ids.indexOf(activeTab);
    let nextIndex = current;
    if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = ids.length - 1;
    else nextIndex = (current + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length;
    e.preventDefault();
    selectTab(ids[nextIndex]);
    e.currentTarget.querySelectorAll<HTMLButtonElement>(".ed-tab")[nextIndex]?.focus();
  };

  return (
    <section className="panel" aria-label="Brief editor">
      <div className="panel-head">
        <div>
          <h3>Brief, checklist &amp; questions</h3>
          <p className="panel-sub">Assembled by code from the slot verdicts — edit anything before you send it.</p>
        </div>
      </div>

      <div className="ed-tabs" role="tablist" aria-label="Editor views" onKeyDown={onTabKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls="editor-panel"
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => selectTab(tab.id)}
            className={`ed-tab pressable${activeTab === tab.id ? " active" : ""}`}
          >
            <tab.Icon size={14} /> {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      <div className="ed-body slim-scroll" id="editor-panel" role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {activeTab === "brief" && (
          <>
            {brief.length === 0 && <p className="ed-empty">No sections yet — add one below…</p>}
            {brief.map((section, i) => (
              <div key={i} className="ed-row">
                <div className="ed-row-head">
                  {editingBrief[i] ? (
                    <input
                      type="text"
                      name={`brief-title-${i}`}
                      autoComplete="off"
                      value={section.title}
                      onChange={(e) => handleBriefChange(i, "title", e.target.value)}
                      className="fm-input grow"
                      placeholder="Section title…"
                      aria-label="Section title"
                    />
                  ) : (
                    <h4 className="ed-section-title">{section.title || "Untitled section"}</h4>
                  )}
                  <button
                    type="button"
                    className="ed-edit-btn pressable"
                    onClick={() => toggleBriefEdit(i)}
                    aria-label={editingBrief[i] ? `Done editing ${section.title}` : `Edit ${section.title}`}
                  >
                    {editingBrief[i] ? "Done" : (<><PenLineIcon size={13} /> Edit</>)}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWithConfirm(`brief-${i}`, () => removeBriefSection(i))}
                    className="icon-del pressable"
                    title={confirmKey === `brief-${i}` ? "Click again to confirm" : "Remove section"}
                    aria-label={confirmKey === `brief-${i}` ? "Confirm remove section" : "Remove section"}
                  >
                    {confirmKey === `brief-${i}` ? (
                      <span className="confirm-text">Sure?</span>
                    ) : (
                      <TrashIcon />
                    )}
                  </button>
                </div>
                {editingBrief[i] ? (
                  <textarea
                    name={`brief-content-${i}`}
                    autoComplete="off"
                    value={section.content}
                    onChange={(e) => handleBriefChange(i, "content", e.target.value)}
                    className="fm-input mono"
                    placeholder="Section content (Markdown supported)…"
                    spellCheck={false}
                    aria-label="Section content"
                  />
                ) : section.content.trim() ? (
                  <BriefPreview content={section.content} />
                ) : (
                  <p className="ed-tbc">To be confirmed</p>
                )}
              </div>
            ))}
            <button type="button" onClick={addBriefSection} className="add-btn pressable">
              + Add Section
            </button>
          </>
        )}

        {activeTab === "checklist" && (
          <>
            {checklist.length === 0 && <p className="ed-empty">No checklist items yet — add one below…</p>}
            {checklist.map((item, i) => (
              <div key={i} className="ed-check">
                <label className="ed-check-hit">
                  <input
                    type="checkbox"
                    name={`checklist-done-${i}`}
                    checked={item.done}
                    onChange={(e) => handleChecklistChange(i, "done", e.target.checked)}
                    aria-label={`Mark checklist item ${i + 1} done`}
                  />
                  <span className="sr-only">Mark done</span>
                </label>
                <AutoGrowTextarea
                  name={`checklist-${i}`}
                  autoComplete="off"
                  value={item.text}
                  onChange={(e) => handleChecklistChange(i, "text", e.target.value)}
                  className="fm-input grow"
                  placeholder="Checklist item…"
                  aria-label="Checklist item text"
                />
                <button
                  type="button"
                  onClick={() => removeWithConfirm(`checklist-${i}`, () => removeChecklistItem(i))}
                  className="icon-del pressable"
                  title={confirmKey === `checklist-${i}` ? "Click again to confirm" : "Remove item"}
                  aria-label={confirmKey === `checklist-${i}` ? "Confirm remove item" : "Remove item"}
                >
                  {confirmKey === `checklist-${i}` ? (
                    <span className="confirm-text">Sure?</span>
                  ) : (
                    <TrashIcon />
                  )}
                </button>
              </div>
            ))}
            <button type="button" onClick={addChecklistItem} className="add-btn pressable">
              + Add Item
            </button>
          </>
        )}

        {activeTab === "questions" && (
          <>
            {questions.length === 0 && <p className="ed-empty">No questions yet — add one below…</p>}
            {questions.map((q, i) => (
              <div
                key={i}
                id={`question-${q.slot_id || `custom-${i}`}`}
                data-slot-id={q.slot_id || undefined}
                className="ed-row"
              >
                <div className="ed-row-head">
                  <span className="ed-q-label">Q{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeWithConfirm(`question-${i}`, () => removeQuestion(i))}
                    className="icon-del pressable"
                    title={confirmKey === `question-${i}` ? "Click again to confirm" : "Remove question"}
                    aria-label={confirmKey === `question-${i}` ? "Confirm remove question" : "Remove question"}
                  >
                    {confirmKey === `question-${i}` ? (
                      <span className="confirm-text">Sure?</span>
                    ) : (
                      <TrashIcon />
                    )}
                  </button>
                </div>
                <textarea
                  name={`question-${i}`}
                  autoComplete="off"
                  value={q.text}
                  onChange={(e) => handleQuestionChange(i, "text", e.target.value)}
                  className="fm-input q"
                  placeholder="Question text…"
                  aria-label={`Question ${i + 1} text`}
                />
                <div className="ed-meta">
                  <span className="ed-closes">
                    Closes:{" "}
                    <strong>
                      {slotNames[q.slot_id] ||
                        (q.slot_id === "style" ? "Style" : q.slot_id) ||
                        "General"}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
            <button type="button" onClick={addQuestion} className="add-btn pressable">
              + Add Question
            </button>
          </>
        )}
      </div>
    </section>
  );
}
