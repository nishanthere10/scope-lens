"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { WorkspaceShell, formatDate } from "@/components/WorkspaceShell";
import { createProject, listProjects, ProjectSummary } from "@/lib/projects";

/**
 * The project grid: every brief the signed-in user has saved.
 *
 * Searching is debounced so typing does not fire a request per keystroke,
 * and the three states the user can be in - loading, empty, failed - each
 * say something useful.
 */
export function ProjectList() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (term: string) => {
    setLoading(true);
    setError(null);
    try {
      setProjects(await listProjects(term));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => load(query), query ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  const submitNew = async (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setError(null);
    try {
      await createProject(name);
      setNewName("");
      await load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the project.");
    } finally {
      setCreating(false);
    }
  };

  const searching = query.trim().length > 0;

  return (
    <WorkspaceShell
      title="Your projects"
      subtitle="Every brief you have saved, with the versions you went through."
    >
      <section className="proj-toolbar">
        <form className="proj-field" role="search" onSubmit={(event) => event.preventDefault()}>
          <label className="proj-label" htmlFor="project-search">
            Search
          </label>
          <input
            className="proj-input"
            id="project-search"
            type="search"
            placeholder="Acme, Globex…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>

        <form className="proj-field" onSubmit={submitNew}>
          <label className="proj-label" htmlFor="project-name">
            New project
          </label>
          <div className="proj-new-row">
            <input
              className="proj-input"
              id="project-name"
              type="text"
              placeholder="Acme rebrand"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
            <button
              className="proj-btn primary pressable"
              type="submit"
              disabled={creating || newName.trim().length === 0}
            >
              {creating ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </section>

      {error ? (
        <p className="proj-error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="proj-status" role="status">
          Loading your projects…
        </p>
      ) : null}

      {!loading && !error && projects.length === 0 ? (
        <div className="proj-empty">
          <h2>{searching ? "Nothing matches that" : "No projects yet"}</h2>
          <p>
            {searching ? (
              <>Try a different name, or <Link href="/app/dashboard">clear the search</Link>.</>
            ) : (
              <>
                Create a project above, or <Link href="/app">analyse a brief</Link> and save it into
                one.
              </>
            )}
          </p>
        </div>
      ) : null}

      {!loading && projects.length > 0 ? (
        <ul className="proj-grid">
          {projects.map((project) => (
            <li key={project.id}>
              <Link className="proj-card" href={`/app/dashboard/${project.id}`}>
                <span className="proj-card-name">{project.name}</span>
                <span className="proj-card-meta">
                  {project.analysis_count} {project.analysis_count === 1 ? "version" : "versions"}
                  {project.latest_version ? ` · latest v${project.latest_version}` : " · no versions yet"}
                </span>
                <span className="proj-card-date">Updated {formatDate(project.updated_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </WorkspaceShell>
  );
}
