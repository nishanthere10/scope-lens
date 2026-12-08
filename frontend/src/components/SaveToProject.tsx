"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { hasStoredSession } from "@/lib/auth";
import { createProject, listProjects, ProjectSummary, saveAnalysis } from "@/lib/projects";
import { AnalyzeResponse, BriefSection, ChecklistItem, Question, RequestType } from "@/lib/types";

interface SaveToProjectProps {
  requestText: string;
  requestType: RequestType;
  response: AnalyzeResponse;
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: Question[];
}

/**
 * Keep this analysis in a project.
 *
 * The saved snapshot carries the *edited* brief, not the raw response: what
 * the user reads on screen is what they keep.
 */
export function SaveToProject({
  requestText,
  requestType,
  response,
  brief,
  checklist,
  questions,
}: SaveToProjectProps) {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selected, setSelected] = useState("");
  const [newName, setNewName] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!hasStoredSession()) {
      setSignedIn(false);
      return;
    }
    setSignedIn(true);
    let cancelled = false;
    listProjects()
      .then((found) => {
        if (cancelled) return;
        setProjects(found);
        if (found.length && !selected) setSelected(found[0].id);
      })
      .catch(() => {
        if (cancelled) return;
        setSignedIn(false);
      });
    return () => {
      cancelled = true;
    };
    // `selected` is intentionally not a dependency: reloading the list must
    // not reset the user's choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const snapshot: AnalyzeResponse = { ...response, brief, checklist, questions };

  const save = async (projectId: string) => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const saved = await saveAnalysis(projectId, requestText, requestType, snapshot);
      const name = projects.find((project) => project.id === projectId)?.name ?? "the project";
      setStatus(`Saved as version ${saved.version} in “${name}”.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the analysis.");
    } finally {
      setBusy(false);
    }
  };

  const createAndSave = async (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const project = await createProject(name);
      const saved = await saveAnalysis(project.id, requestText, requestType, snapshot);
      setProjects((current) => [project, ...current]);
      setSelected(project.id);
      setNewName("");
      setStatus(`Created “${project.name}” and saved this as version ${saved.version}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the project.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="proj-save" aria-label="Save to project">
      <div className="proj-save-head">
        <div>
          <h3>Keep this brief</h3>
          <p className="panel-sub">
            Save the brief to a project so you can come back to it, compare versions, and restore an
            earlier one.
          </p>
        </div>
        <button
          className="proj-btn pressable"
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
        >
          {open ? "Close" : "Save to project"}
        </button>
      </div>

      {open ? (
        <div className="proj-save-body">
          {signedIn === false ? (
            <div className="proj-field">
              <p className="proj-note">
                Sign in with a magic link or OAuth to save this brief to a project and track versions.
              </p>
              <div>
                <Link className="proj-btn primary pressable" href="/login">
                  Sign in to save
                </Link>
              </div>
            </div>
          ) : (
            <>
              {projects.length > 0 ? (
            <div className="proj-field">
              <label className="proj-label" htmlFor="save-project">
                Project
              </label>
              <div className="proj-new-row">
                <select
                  className="proj-input"
                  id="save-project"
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
                <button
                  className="proj-btn primary pressable"
                  type="button"
                  onClick={() => selected && save(selected)}
                  disabled={busy || !selected}
                >
                  Save here
                </button>
              </div>
            </div>
          ) : (
            <p className="proj-note">You have no projects yet. Create one below to save this brief.</p>
          )}

          <form className="proj-field" onSubmit={createAndSave}>
            <label className="proj-label" htmlFor="save-new-project">
              Or start a new project
            </label>
            <div className="proj-new-row">
              <input
                className="proj-input"
                id="save-new-project"
                type="text"
                placeholder="Acme rebrand"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
              />
              <button
                className="proj-btn pressable"
                type="submit"
                disabled={busy || newName.trim().length === 0}
              >
                Create and save
              </button>
            </div>
          </form>

          {status ? (
            <p className="proj-status" role="status">
              {status}
            </p>
          ) : null}
              {error ? (
                <p className="proj-error" role="alert">
                  {error}
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
