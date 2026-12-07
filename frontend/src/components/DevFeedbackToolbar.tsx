"use client";

import dynamic from "next/dynamic";

/**
 * Agentation — visual feedback toolbar for AI coding agents.
 *
 * Click any element in the running app, leave a note, and copy structured
 * output (selectors, positions, nearby text) that points an agent at the
 * exact code to change.
 *
 * Why it is wrapped instead of imported directly:
 *  - `ssr: false` keeps this browser-only widget out of the server render,
 *    so it can never cause a hydration mismatch.
 *  - the NODE_ENV guard keeps it out of production builds entirely, so the
 *    deployed app stays exactly as verified.
 *  - `dynamic` moves the package into its own chunk; nothing is downloaded
 *    unless the toolbar actually renders.
 *
 * Agent Sync (optional): set NEXT_PUBLIC_AGENTATION_ENDPOINT to the URL of a
 * running `agentation-mcp server` (default port 4747). Without an endpoint the
 * toolbar still works — annotations are copied to the clipboard.
 */
const Agentation = dynamic(
  () => import("agentation").then((mod) => mod.Agentation),
  { ssr: false },
);

export function DevFeedbackToolbar() {
  if (process.env.NODE_ENV !== "development") return null;

  return (
    <Agentation
      appName="ScopeLens"
      endpoint={process.env.NEXT_PUBLIC_AGENTATION_ENDPOINT ?? "http://localhost:4747"}
    />
  );
}
