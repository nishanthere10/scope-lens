import { AnalyzeRequest, AnalyzeResponse } from "./types";

/**
 * Where the browser sends API calls.
 *
 * Empty means "same origin": the browser asks the Next.js server, which
 * forwards the request to the API at `API_ORIGIN` (a runtime variable, see
 * `frontend/server.js`). Nothing about the API's address is baked into the
 * bundle at build time, so the same image can be pointed at another API and
 * the browser never needs a CORS preflight.
 *
 * `NEXT_PUBLIC_API_URL` still wins when it is set - that is how local
 * development talks to an API on another port.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ANALYSE_TIMEOUT_MS = 90_000; // A cold container can take ~1 min to boot.

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const STATUSES = new Set(["Confirmed", "Unclear", "Missing"]);
const ARRAY_FIELDS = ["points", "slots", "brief", "checklist", "questions", "lexicon_flags"] as const;

/**
 * Runtime contract guard (spec §7: schema-validated both ways). Pydantic owns
 * the inbound request; this rejects a malformed response before the UI can
 * render `undefined`, and gives the user a clean retry instead of a crash.
 */
export function parseAnalyzeResponse(value: unknown): AnalyzeResponse {
  if (!isRecord(value)) throw new Error("The server returned an unexpected response.");
  for (const field of ARRAY_FIELDS) {
    if (!Array.isArray(value[field])) throw new Error("The server returned an unexpected response.");
  }
  const completeness = value.completeness;
  if (!isRecord(completeness) || typeof completeness.score !== "number" || Number.isNaN(completeness.score)) {
    throw new Error("The server returned an unexpected response.");
  }
  const slots = value.slots as unknown[];
  for (const slot of slots) {
    if (!isRecord(slot) || typeof slot.id !== "string" || typeof slot.name !== "string" || !STATUSES.has(String(slot.status))) {
      throw new Error("The server returned an unexpected response.");
    }
  }
  if (typeof value.audit_id !== "string") throw new Error("The server returned an unexpected response.");
  return value as unknown as AnalyzeResponse;
}

export async function analyzeRequest(request: AnalyzeRequest): Promise<AnalyzeResponse> {
  const response = await fetchWithTimeout(
    `${API_BASE}/analyse`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    },
    ANALYSE_TIMEOUT_MS,
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Analysis failed" }));
    throw new Error(typeof error.detail === "string" ? error.detail : "Analysis failed");
  }

  return parseAnalyzeResponse(await response.json());
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/health`, { method: "GET" }, 10_000);
    return response.ok;
  } catch {
    return false;
  }
}

export { API_BASE };
