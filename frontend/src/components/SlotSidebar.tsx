"use client";

import type { ComponentType } from "react";
import { SlotResult } from "@/lib/types";
import {
  AlertCircleIcon,
  CheckIcon,
  CircleDashedIcon,
  PanelIcon,
  ScanTextIcon,
  SearchIcon,
  XIcon,
} from "@/components/icons";

const RING_R = 18;
const RING_C = 2 * Math.PI * RING_R;

const STATUS_ICONS: Record<string, ComponentType<{ size?: number }>> = {
  Confirmed: CheckIcon,
  Unclear: AlertCircleIcon,
  Missing: XIcon,
  pending: CircleDashedIcon,
};

export type SidebarSlot = Pick<SlotResult, "id" | "name" | "blocker"> & Partial<SlotResult>;

/** Pre-analysis slot matrix (ids/names/blockers mirror api/slots.json). */
export const DEFAULT_SLOTS: SidebarSlot[] = [
  { id: "deliverables", name: "Deliverables", blocker: true },
  { id: "pages", name: "Pages / Screens", blocker: true },
  { id: "features", name: "Features / Functionality", blocker: true },
  { id: "content_owner", name: "Content Owner", blocker: false },
  { id: "assets", name: "Assets / Media", blocker: false },
  { id: "deadline", name: "Deadline / Launch Date", blocker: true },
  { id: "budget", name: "Budget / Cost Range", blocker: false },
  { id: "acceptance", name: "Acceptance Criteria", blocker: false },
  { id: "approver", name: "Approver / Sign-off", blocker: false },
  { id: "revisions", name: "Revisions Included", blocker: false },
  { id: "hosting", name: "Hosting / Deployment", blocker: false },
  { id: "maintenance", name: "Maintenance / Support", blocker: false },
];

/** Which workspace surface the sidebar is pointing at. */
export type WorkspaceSection = "analyzer" | "results";

interface SlotSidebarProps {
  slots: SidebarSlot[];
  query: string;
  onQueryChange: (q: string) => void;
  onSlotSelect: (slot: SidebarSlot) => void;
  /** Currently open workspace surface — drives the active nav item. */
  section?: WorkspaceSection;
  /** Navigate to a workspace surface (Analyzer pane / Results panel). */
  onNavigate?: (section: WorkspaceSection) => void;
}

export function SlotSidebar({
  slots,
  query,
  onQueryChange,
  onSlotSelect,
  section = "analyzer",
  onNavigate,
}: SlotSidebarProps) {
  const visible = slots.filter((s) =>
    s.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const total = slots.length || 12;
  const confirmed = slots.filter((slot) => slot.status === "Confirmed").length;
  const confirmedPct = total ? Math.round((confirmed / total) * 100) : 0;

  const go = (target: WorkspaceSection) => {
    if (onNavigate) onNavigate(target);
  };

  return (
    <aside className="dash-side" aria-label="ScopeLens workspace">
      <div className="side-search">
        <SearchIcon size={16} />
        <input
          id="slot-search"
          name="slot-search"
          autoComplete="off"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search slots…"
          aria-label="Search slots"
        />
        <span className="kbd">{"⌘\u00A0F"}</span>
      </div>
      <div className="side-label">OVERVIEW</div>
      <nav className="side-nav" aria-label="Workspace">
        <button
          type="button"
          className={`side-link pressable${section === "analyzer" ? " active" : ""}`}
          onClick={() => go("analyzer")}
          aria-current={section === "analyzer" ? "page" : undefined}
        >
          <ScanTextIcon size={17} />
          Analyzer
        </button>
        <button
          type="button"
          className={`side-link pressable${section === "results" ? " active" : ""}`}
          onClick={() => go("results")}
          aria-current={section === "results" ? "page" : undefined}
        >
          <PanelIcon size={17} />
          Results
        </button>
      </nav>
      <div className="side-label">REQUEST SLOTS</div>
      <div className="slot-progress">
        <div className="progress-ring-wrap">
          <svg
            className="progress-ring"
            viewBox="0 0 44 44"
            width="44"
            height="44"
            role="progressbar"
            aria-valuenow={confirmed}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label={`${confirmed} of ${total} slots confirmed`}
          >
            <circle className="progress-ring-track" cx="22" cy="22" r={RING_R} />
            <circle
              className="progress-ring-fill"
              cx="22"
              cy="22"
              r={RING_R}
              strokeDasharray={RING_C}
              strokeDashoffset={RING_C * (1 - (total ? confirmed / total : 0))}
            />
          </svg>
          <div className="progress-ring-text">
            <span className="progress-ring-count">
              {confirmed}/{total}
              <span className="progress-ring-pct">{confirmedPct}%</span>
            </span>
            <span className="progress-ring-label">slots confirmed</span>
          </div>
        </div>
        <div className="slot-legend" aria-hidden="true">
          <span>
            <CheckIcon size={12} /> Confirmed
          </span>
          <span>
            <AlertCircleIcon size={12} /> Unclear
          </span>
          <span>
            <XIcon size={12} /> Missing
          </span>
        </div>
      </div>
      <div className="slot-list slim-scroll">
        {visible.map((slot) => {
          const status = slot.status ?? "pending";
          const actionable = !!slot.quote || status !== "pending";
          return (
            <button
              key={slot.id}
              type="button"
              className="slot-row pressable"
              title={
                slot.quote
                  ? `Highlight “${slot.quote}”`
                  : status !== "pending"
                    ? `Ask the question that closes ${slot.name}`
                    : slot.name
              }
              aria-label={`${slot.name} — ${status}${actionable ? "" : " (not analyzed yet)"}`}
              onClick={() => onSlotSelect(slot)}
            >
              <span className="slot-ic" aria-hidden="true">
                <span className="slot-glyph" data-status={status}>
                  {(() => {
                    const StatusIcon = STATUS_ICONS[status] ?? CircleDashedIcon;
                    return <StatusIcon size={12} />;
                  })()}
                </span>
              </span>
              <span className="slot-main">
                <span className="slot-name">{slot.name}</span>
                {slot.blocker && <span className="slot-blocker">BLOCKER</span>}
              </span>
            </button>
          );
        })}
        {visible.length === 0 && (
          <p className="slot-empty">No slots match.</p>
        )}
      </div>
    </aside>
  );
}
