"use client";

import { BriefSection, ChecklistItem, Question } from "@/lib/types";

interface ExportBarProps {
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
  requestText: string;
  completeness: any;
  slots: any[];
  lexiconFlags: any[];
}

export function ExportBar({ 
  brief, 
  checklist, 
  questions, 
  requestText,
  completeness,
  slots,
  lexiconFlags
}: ExportBarProps) {
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      alert(`${label} copied to clipboard!`);
    }).catch(() => {
      alert(`Failed to copy ${label}`);
    });
  };

  const generateMarkdown = () => {
    const lines = [
      "# ScopeLens Brief",
      "",
      "## Original Request",
      "> " + requestText.split("\n").join("\n> "),
      "",
      `## Completeness Score: ${completeness?.score?.toFixed(1) || 0}%`,
      "",
      `**Blockers:** ${completeness?.confirmed_blockers || 0}/${completeness?.total_blockers || 0}`,
      `**Scope:** ${completeness?.confirmed_scope || 0}/${completeness?.total_scope || 0}`,
      `**Deadline:** ${completeness?.confirmed_deadline || 0}/${completeness?.total_deadline || 0}`,
      `**Content:** ${completeness?.confirmed_content || 0}/${completeness?.total_content || 0}`,
      `**Style:** ${completeness?.confirmed_style || 0}/${completeness?.total_style || 0}`,
      `**Budget:** ${completeness?.confirmed_budget || 0}/${completeness?.total_budget || 0}`,
      "",
      "---",
      "",
      "## Brief",
      "",
      ...brief.flatMap((section) => [
        `### ${section.title}`,
        "",
        section.content || "*To be confirmed*",
        "",
      ]),
      "---",
      "",
      "## Deliverables Checklist",
      "",
      ...checklist.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`),
      "",
      "---",
      "",
      "## Client Questions",
      "",
      ...questions.map((q, i) => `${i + 1}. ${q.text} (Slot: ${q.slot_id}, Rank: ${q.rank})`),
      "",
      "---",
      "",
      "## Lexicon Flags",
      "",
      ...lexiconFlags.map((f) => `- **${f.term}**: ${f.decision} (matched: "${f.matched_text}")`),
      "",
      "---",
      "",
      "## Slot Details",
      "",
      ...slots.map((s) => {
        const status = s.status || "Missing";
        const quote = s.quote ? ` — "${s.quote}"` : "";
        return `- **${s.name}** (${status})${quote}`;
      }),
    ];
    return lines.join("\n");
  };

  const downloadMarkdown = () => {
    const markdown = generateMarkdown();
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `scopelens-brief-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyBrief = () => {
    const text = brief.map((s) => `### ${s.title}\n\n${s.content || "*To be confirmed*"}`).join("\n\n");
    copyToClipboard(text, "Brief");
  };

  const copyChecklist = () => {
    const text = checklist.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`).join("\n");
    copyToClipboard(text, "Checklist");
  };

  const copyQuestions = () => {
    const text = questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
    copyToClipboard(text, "Questions");
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
      <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Export & Copy</h3>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={copyBrief}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          Copy Brief
        </button>
        <button
          onClick={copyChecklist}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
        >
          Copy Checklist
        </button>
        <button
          onClick={copyQuestions}
          className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm"
        >
          Copy Questions
        </button>
        <button
          onClick={downloadMarkdown}
          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
        >
          Download Markdown
        </button>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
        Each button copies that section to your clipboard. Download gets everything as a single Markdown file.
      </p>
    </div>
  );
}