export type PointStatus = "Confirmed" | "Unclear" | "Missing";
export type RequestType = "website" | "app" | "design";
export type SlotCategory = "scope" | "deadline" | "content" | "style" | "budget";

export interface ExtractedPoint {
  slot_id: string | null;
  status: PointStatus;
  quote: string;
  explanation: string;
  quote_start?: number | null;
  quote_end?: number | null;
  source: "model" | "lexicon" | "rule";
}

export interface SlotResult {
  id: string;
  name: string;
  status: PointStatus;
  quote?: string | null;
  explanation?: string | null;
  question?: string | null;
  blocker: boolean;
  rank: number;
  category: SlotCategory;
  quote_start?: number | null;
  quote_end?: number | null;
  source?: "model" | "lexicon" | "rule" | null;
}

export interface LexiconFlag {
  term: string;
  decision: string;
  category: string;
  matched_text: string;
  start: number;
  end: number;
}

export interface CompletenessScore {
  score: number;
  confirmed_blockers: number;
  total_blockers: number;
  confirmed_scope: number;
  total_scope: number;
  confirmed_deadline: number;
  total_deadline: number;
  confirmed_style: number;
  total_style: number;
  confirmed_content: number;
  total_content: number;
  confirmed_budget: number;
  total_budget: number;
}

export interface BriefSection {
  title: string;
  content: string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface Question {
  text: string;
  slot_id: string;
  rank: number;
}

export interface AnalyzeRequest {
  request_text: string;
  request_type: RequestType;
}

export interface AnalyzeResponse {
  points: ExtractedPoint[];
  slots: SlotResult[];
  completeness: CompletenessScore;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
  lexicon_flags: LexiconFlag[];
  audit_id: string;
  note?: string | null;
}

export interface Highlight {
  quote: string;
  start: number | null;
  end: number | null;
}

export const SLOT_CATEGORIES: Record<SlotCategory, { label: string; color: string }> = {
  scope: { label: "Scope", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  deadline: { label: "Deadline", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
  content: { label: "Content", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  style: { label: "Style", color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
  budget: { label: "Budget", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
};

export const STATUS_COLORS: Record<PointStatus, string> = {
  Confirmed: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-green-300",
  Unclear: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 border-yellow-300",
  Missing: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200 border-gray-300",
};

export const STATUS_ICONS: Record<PointStatus, string> = {
  Confirmed: "✓",
  Unclear: "?",
  Missing: "✗",
};
