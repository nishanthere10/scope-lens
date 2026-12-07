"use client";

import { useState } from "react";
import type { ComponentType } from "react";
import {
  CheckCheckIcon,
  DownloadIcon,
  FileTextIcon,
  ListChecksIcon,
  MessageQuestionIcon,
} from "@/components/icons";
import { SaveToProject } from "@/components/SaveToProject";
import {
  AnalyzeResponse,
  BriefSection,
  ChecklistItem,
  Question,
  RequestType,
} from "@/lib/types";
import { FollowupDiff } from "@/lib/diff";

interface ExportBarProps {
  response: AnalyzeResponse;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
  requestText: string;
  requestType: RequestType;
  followupDiff?: FollowupDiff | null;
}

/**
 * The PDF renderer is a Next.js route handler on this app's own origin
 * (`/api/export/pdf`), not a FastAPI endpoint — calling the API origin here
 * 404s and silently downgrades every download to Markdown.
 */
const PDF_ENDPOINT = "/api/export/pdf";

function buildMarkdown(
  response: AnalyzeResponse,
  brief: BriefSection[],
  checklist: ChecklistItem[],
  questions: Question[],
  requestText: string,
  followupDiff?: FollowupDiff | null,
): string {
  const { completeness, lexicon_flags, slots } = response;
  return [
    "# ScopeLens brief",
    "",
    "## Original request",
    `> ${requestText.split("\n").join("\n> ")}`,
    "",
    `## Completeness: ${completeness.score.toFixed(1)}%`,
    "",
    `- Blockers: ${completeness.confirmed_blockers}/${completeness.total_blockers}`,
    `- Scope: ${completeness.confirmed_scope}/${completeness.total_scope}`,
    `- Deadline: ${completeness.confirmed_deadline}/${completeness.total_deadline}`,
    `- Content: ${completeness.confirmed_content}/${completeness.total_content}`,
    `- Style: ${completeness.confirmed_style}/${completeness.total_style}`,
    `- Budget: ${completeness.confirmed_budget}/${completeness.total_budget}`,
    "",
    "## Brief",
    "",
    ...brief.flatMap((section) => [`### ${section.title}`, "", section.content || "*To be confirmed*", ""]),
    "## Deliverables checklist",
    "",
    ...checklist.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`),
    "",
    "## Client questions",
    "",
    ...questions.map((question, index) => `${index + 1}. ${question.text} (closes: ${question.slot_id})`),
    "",
    "## Vague wording",
    "",
    ...(lexicon_flags.length
      ? lexicon_flags.map((flag) => `- **${flag.term}** - ${flag.decision} (matched “${flag.matched_text}”)`)
      : ["- None detected"]),
    "",
    ...(followupDiff
      ? [
          "## Follow-up changes",
          "",
          ...(followupDiff.changes.length
            ? followupDiff.changes.map(
                (change) => `- **${change.name}** - ${change.before} → ${change.after}`,
              )
            : ["- No slot verdict changed"]),
          "",
          `Still open: ${followupDiff.stillOpen.map((slot) => slot.name).join(", ") || "none"}`,
          "",
        ]
      : []),
    "## Slot verdicts",
    "",
    ...slots.map((slot) => `- **${slot.name}** (${slot.status})${slot.quote ? ` - “${slot.quote}”` : ""}`),
    "",
    `_Audit id: ${response.audit_id}_`,
  ].join("\n");
}

export function ExportBar({
  response,
  brief,
  checklist,
  questions,
  requestText,
  requestType,
  followupDiff = null,
}: ExportBarProps) {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(label);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const copyBrief = () =>
    copy("brief", brief.map((section) => `### ${section.title}\n\n${section.content || "*To be confirmed*"}`).join("\n\n"));
  const copyChecklist = () =>
    copy("checklist", checklist.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`).join("\n"));
  const copyQuestions = () =>
    copy("questions", questions.map((question, index) => `${index + 1}. ${question.text}`).join("\n"));

  const download = () => {
    const markdown = buildMarkdown(response, brief, checklist, questions, requestText, followupDiff);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `scopelens-brief-${Date.now()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadPDF = async () => {
    try {
      const res = await fetch(PDF_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestText,
          requestType,
          completeness: response.completeness,
          brief,
          checklist,
          questions,
          lexiconFlags: response.lexicon_flags,
          slots: response.slots,
          followupDiff,
          auditId: response.audit_id,
        }),
      });

      if (!res.ok) {
        throw new Error("PDF generation failed");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `scopelens-brief-${Date.now()}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("PDF download failed:", error);
      // Fallback to markdown
      download();
    }
  };

  const buttons: { label: string; text: string; onClick: () => void; className: string; Icon: ComponentType<{ size?: number }> }[] = [
    { label: "brief", text: "Copy brief", onClick: copyBrief, className: "ink", Icon: FileTextIcon },
    { label: "checklist", text: "Copy checklist", onClick: copyChecklist, className: "blue", Icon: ListChecksIcon },
    { label: "questions", text: "Copy questions", onClick: copyQuestions, className: "blue", Icon: MessageQuestionIcon },
  ];

  return (
    <section className="panel" aria-label="Export">
      <div className="panel-head tight">
        <div>
          <h3>Export pack</h3>
          <p className="panel-sub">Each button copies that section on its own; the downloads contain everything.</p>
        </div>
      </div>
      <div className="export-row">
        {buttons.map((button) => (
          <button
            key={button.label}
            type="button"
            onClick={button.onClick}
            className={`btn-copy pressable ${button.className}`}
          >
            {copied === button.label ? (
              <>
                <CheckCheckIcon size={15} /> Copied
              </>
            ) : (
              <>
                <button.Icon size={15} /> {button.text}
              </>
            )}
          </button>
        ))}
        <button type="button" onClick={download} className="btn-copy pressable grey">
          <DownloadIcon size={15} /> Download Markdown
        </button>
        <button type="button" onClick={downloadPDF} className="btn-copy pressable green">
          <DownloadIcon size={15} /> Download PDF
        </button>
      </div>
      <SaveToProject
        requestText={requestText}
        requestType={requestType}
        response={response}
        brief={brief}
        checklist={checklist}
        questions={questions}
      />
    </section>
  );
}
