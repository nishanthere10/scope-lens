/**
 * Projects API client.
 *
 * Every call goes through `authFetch`, so a 401 is turned into a refresh
 * and a retry without the caller having to think about it.
 */

import { API_BASE } from "./api";
import { authFetch } from "./auth";
import { AnalyzeResponse, RequestType } from "./types";

export interface ProjectSummary {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  analysis_count: number;
  latest_version: number | null;
}

export interface SavedAnalysis {
  id: string;
  project_id: string;
  version: number;
  request_text: string;
  request_type: RequestType;
  /**
   * The stored brief. Typed as a partial because a brief saved months ago
   * must still open after the response shape has moved on.
   */
  response_json: Partial<AnalyzeResponse>;
  created_at: string;
}

export interface ProjectDetail extends ProjectSummary {
  analyses: SavedAnalysis[];
}

async function readError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => null);
  if (body && typeof body.detail === "string") return body.detail;
  return fallback;
}

async function request<T>(path: string, init: RequestInit = {}, fallback = "The request failed"): Promise<T> {
  const response = await authFetch(`${API_BASE}${path}`, init);
  if (!response.ok) {
    throw new Error(await readError(response, fallback));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function listProjects(query?: string): Promise<ProjectSummary[]> {
  const term = (query ?? "").trim();
  const suffix = term ? `?q=${encodeURIComponent(term)}` : "";
  return request<ProjectSummary[]>(`/projects${suffix}`, {}, "Could not load your projects");
}

export async function createProject(name: string): Promise<ProjectSummary> {
  return request<ProjectSummary>(
    "/projects",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    },
    "Could not create the project",
  );
}

export async function getProject(projectId: string): Promise<ProjectDetail> {
  return request<ProjectDetail>(`/projects/${projectId}`, {}, "Could not load the project");
}

export async function renameProject(projectId: string, name: string): Promise<ProjectSummary> {
  return request<ProjectSummary>(
    `/projects/${projectId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    },
    "Could not rename the project",
  );
}

export async function deleteProject(projectId: string): Promise<void> {
  await request<void>(`/projects/${projectId}`, { method: "DELETE" }, "Could not delete the project");
}

export async function duplicateProject(projectId: string): Promise<ProjectDetail> {
  return request<ProjectDetail>(
    `/projects/${projectId}/duplicate`,
    { method: "POST" },
    "Could not duplicate the project",
  );
}

export async function saveAnalysis(
  projectId: string,
  requestText: string,
  requestType: RequestType,
  response: AnalyzeResponse,
): Promise<SavedAnalysis> {
  return request<SavedAnalysis>(
    `/projects/${projectId}/analyses`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request_text: requestText, request_type: requestType, response_json: response }),
    },
    "Could not save the analysis",
  );
}

/** Restore an old version by appending it as the new head. */
export async function restoreVersion(projectId: string, version: number): Promise<SavedAnalysis> {
  return request<SavedAnalysis>(
    `/projects/${projectId}/analyses/${version}/restore`,
    { method: "POST" },
    "Could not restore that version",
  );
}
