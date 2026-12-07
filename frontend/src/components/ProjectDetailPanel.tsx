"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FollowupDiffPanel } from "@/components/Followup";
import { WorkspaceShell, formatDate } from "@/components/WorkspaceShell";
import { buildVersionDiff } from "@/lib/diff";
import {
  deleteProject,
  duplicateProject,
  getProject,
  ProjectDetail,
  renameProject,
  restoreVersion,
} from "@/lib/projects";
import { SlotResult } from "@/lib/types";

interface ProjectDetailPanelProps {
  projectId: string;
}

/**
 * One project: its versions, the saved brief for the selected version, and
 * what changed between that version and the one before it.
 *
 * Restoring never rewrites the past - it appends the old version as the
 * new head, which is what the API does too.
 */
export function ProjectDetailPanel({ projectId }: ProjectDetailPanelProps) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await getProject(projectId);
      setProject(detail);
      setSelectedVersion((current) => {
        if (current !== null && detail.analyses.some((analysis) => analysis.version === current)) {
          return current;
        }
        return detail.analyses.length ? detail.analyses[detail.analyses.length - 1].version : null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = useMemo(
    () => project?.analyses.find((analysis) => analysis.version === selectedVersion) ?? null,
    [project, selectedVersion],
  );

  const previous = useMemo(() => {
    if (!project || !selected) return null;
    const index = project.analyses.findIndex((analysis) => analysis.version === selected.version);
    return index > 0 ? project.analyses[index - 1] : null;
  }, [project, selected]);

  const diff = useMemo(() => {
    if (!previous || !selected) return null;
    const before = (previous.response_json.slots ?? []) as SlotResult[];
    const after = (selected.response_json.slots ?? []) as SlotResult[];
    if (!before.length || !after.length) return null;
    return buildVersionDiff(before, after);
  }, [previous, selected]);

  const onRestore = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const restored = await restoreVersion(projectId, selected.version);
      await load();
      setSelectedVersion(restored.version);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore that version.");
    } finally {
      setBusy(false);
    }
  };

  const onDuplicate = async () => {
    setBusy(true);
    setError(null);
    try {
      const copy = await duplicateProject(projectId);
      router.push(`/app/dashboard/${copy.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not duplicate the project.");
      setBusy(false);
    }
  };

  const onDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteProject(projectId);
      router.replace("/app/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the project.");
      setBusy(false);
    }
  };

  const onRename = async () => {
    const name = draftName.trim();
    if (!name || !project) {
      setRenaming(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await renameProject(projectId, name);
      setProject({ ...project, ...updated });
      setRenaming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rename the project.");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !project) {
    return (
      <WorkspaceShell title="Project">
        <p className="proj-status" role="status">
          Loading the project…
        </p>
      </WorkspaceShell>
    );
  }

  if (!project) {
    return (
      <WorkspaceShell title="Project">
        <p className="proj-error" role="alert">
          {error ?? "That project could not be found."}
        </p>
      </WorkspaceShell>
    );
  }

  const brief = selected?.response_json.brief ?? [];
  const checklist = selected?.response_json.checklist ?? [];
  const questions = selected?.response_json.questions ?? [];
  const completeness = selected?.response_json.completeness;
  const slots = (selected?.response_json.slots ?? []) as SlotResult[];

  return (
    <WorkspaceShell
      title={project.name}
      subtitle={`${project.analysis_count} ${project.analysis_count === 1 ? "version" : "versions"} · updated ${formatDate(project.updated_at)}`}
      actions={
        <>
          {renaming ? (
            <>
              <input
                className="proj-input proj-rename"
                type="text"
                aria-label="New project name"
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
              />
              <button className="proj-btn primary pressable" type="button" onClick={onRename} disabled={busy}>
                Save name
              </button>
              <button className="proj-btn ghost pressable" type="button" onClick={() => setRenaming(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button
              className="proj-btn ghost pressable"
              type="button"
              onClick={() => {
                setDraftName(project.name);
                setRenaming(true);
              }}
            >
              Rename
            </button>
          )}
          <button className="proj-btn ghost pressable" type="button" onClick={onDuplicate} disabled={busy}>
            Duplicate
          </button>
          <button className="proj-btn danger pressable" type="button" onClick={onDelete} disabled={busy}>
            Delete
          </button>
        </>
      }
    >
      {error ? (
        <p className="proj-error" role="alert">
          {error}
        </p>
      ) : null}

      {project.analyses.length === 0 ? (
        <div className="proj-empty">
          <h2>No versions saved yet</h2>
          <p>
            Open the <a href="/app">analyzer</a>, run a brief, then use “Save to project” to keep it
            here.
          </p>
        </div>
      ) : (
        <>
          <section className="proj-toolbar">
            <div className="proj-field">
              <label className="proj-label" htmlFor="version-select">
                Version
              </label>
              <select
                className="proj-input"
                id="version-select"
                value={selectedVersion ?? ""}
                onChange={(event) => setSelectedVersion(Number(event.target.value))}
              >
                {project.analyses.map((analysis) => (
                  <option key={analysis.version} value={analysis.version}>
                    Version {analysis.version} — {formatDate(analysis.created_at)}
                  </option>
                ))}
              </select>
            </div>
            <div className="proj-field">
              <span className="proj-label">Actions</span>
              <button
                className="proj-btn pressable"
                type="button"
                onClick={onRestore}
                disabled={busy || !selected || selected.version === project.latest_version}
                title={
                  selected && selected.version === project.latest_version
                    ? "This is already the latest version"
                    : "Append this version as the new head"
                }
              >
                Restore this version
              </button>
            </div>
          </section>

          {diff ? (
            <FollowupDiffPanel
              diff={diff}
              onDismiss={() => setSelectedVersion(selectedVersion)}
              title={`Version ${selected?.version} compared with version ${previous?.version}`}
              ariaLabel="Version changes"
              emptyMessage="No slot verdict changed between these two versions."
            />
          ) : null}

          {selected ? (
            <section className="proj-version" aria-label={`Version ${selected.version}`}>
              <h2 className="proj-version-title">
                Version {selected.version}
                <span className="proj-version-date">{formatDate(selected.created_at)}</span>
              </h2>

              <blockquote className="proj-request">{selected.request_text}</blockquote>

              {completeness ? (
                <p className="proj-score">
                  <strong>{completeness.score.toFixed(1)}%</strong> complete ·{" "}
                  {completeness.confirmed_blockers}/{completeness.total_blockers} blockers confirmed
                </p>
              ) : null}

              {brief.length > 0 ? (
                <div className="proj-block">
                  <h3>Brief</h3>
                  {brief.map((section) => (
                    <section key={section.title} className="proj-brief-section">
                      <h4>{section.title}</h4>
                      <pre className="proj-pre">{section.content}</pre>
                    </section>
                  ))}
                </div>
              ) : null}

              {checklist.length > 0 ? (
                <div className="proj-block">
                  <h3>Deliverables checklist</h3>
                  <ul className="proj-checklist">
                    {checklist.map((item) => (
                      <li key={item.text}>
                        <span aria-hidden="true">{item.done ? "☑" : "☐"}</span> {item.text}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {questions.length > 0 ? (
                <div className="proj-block">
                  <h3>Client questions</h3>
                  <ol className="proj-questions">
                    {questions.map((question, index) => (
                      <li key={`${question.slot_id}-${index}`}>{question.text}</li>
                    ))}
                  </ol>
                </div>
              ) : null}

              {slots.length > 0 ? (
                <div className="proj-block">
                  <h3>Slot verdicts</h3>
                  <ul className="proj-slots">
                    {slots.map((slot) => (
                      <li key={slot.id} className="proj-slot">
                        <span className="proj-slot-name">{slot.name}</span>
                        <span className={`proj-slot-status ${slot.status.toLowerCase()}`}>{slot.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </WorkspaceShell>
  );
}
