"use client";

import type { ComponentType } from "react";
import {
  CheckIcon,
  LayersIcon,
  ListChecksIcon,
  QuoteIcon,
  SparklesIcon,
} from "@/components/icons";

export type StageState = "pending" | "running" | "done";

interface Stage {
  name: string;
  sub: string;
  icon: ComponentType<{ size?: number }>;
}

const STAGES: Stage[] = [
  { name: "Extract", sub: "Groq", icon: SparklesIcon },
  { name: "Verify", sub: "Quotes", icon: QuoteIcon },
  { name: "Slots", sub: "12 slots", icon: LayersIcon },
  { name: "Rank", sub: "Questions", icon: ListChecksIcon },
];

export function PipelineStrip({
  states,
  isAnalyzing,
}: {
  states: StageState[];
  isAnalyzing: boolean;
}) {
  const stateLabel = (s: StageState) => (s === "done" ? "done" : s === "running" ? "running" : "pending");

  return (
    <div className="pipeline" data-running={isAnalyzing} aria-label="Analysis pipeline" role="list">
      {STAGES.map((stage, i) => {
        const StageIcon = stage.icon;
        return (
          <div key={stage.name} className="pipe-seg">
            {i > 0 && <div className="pipe-line" aria-hidden="true" />}
            <div
              className="pipe-card"
              data-state={states[i] ?? "pending"}
              role="listitem"
              aria-label={`${stage.name}: ${stateLabel(states[i] ?? "pending")}`}
            >
              <span className="pipe-dot" aria-hidden="true">
                {states[i] === "done" ? <CheckIcon size={13} /> : i + 1}
              </span>
              <span className="pipe-txt">
                <span className="pipe-name">
                  <StageIcon size={14} />
                  {stage.name}
                </span>
                <span className="pipe-sub">{stage.sub}</span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
