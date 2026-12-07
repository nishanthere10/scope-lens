"use client";

import { useEffect } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { CompletenessScore } from "@/lib/types";
import { GaugeIcon } from "@/components/icons";

interface CompletenessMeterProps {
  completeness: CompletenessScore;
}

export function CompletenessMeter({ completeness }: CompletenessMeterProps) {
  const score = completeness.score;
  const tone = score >= 70 ? "green" : score >= 40 ? "amber" : "red";

  // Spring the headline number to the new score; the bar below animates via
  // its CSS transform transition. Reduced-motion users get the final value
  // immediately (MotionConfig at the workspace root).
  const spring = useSpring(0, { stiffness: 90, damping: 22, mass: 0.6 });
  const display = useTransform(spring, (v) => `${Math.max(0, v).toFixed(1)}%`);
  useEffect(() => {
    spring.set(score);
  }, [spring, score]);

  const groups = [
    { label: "Scope", confirmed: completeness.confirmed_scope, total: completeness.total_scope },
    { label: "Deadline", confirmed: completeness.confirmed_deadline, total: completeness.total_deadline },
    { label: "Content", confirmed: completeness.confirmed_content, total: completeness.total_content },
    { label: "Style", confirmed: completeness.confirmed_style, total: completeness.total_style },
    { label: "Budget", confirmed: completeness.confirmed_budget, total: completeness.total_budget },
  ].filter((group) => group.total > 0);

  return (
    <section className="panel" aria-label="Completeness score">
      <div className="panel-body">
        <div className="meter-top">
          <div>
            <h3 className="meter-title">
              <GaugeIcon size={17} /> Completeness
            </h3>
            <p className="panel-sub meter-desc">
              Blocker-weighted: blockers ×3, other scope/deadline ×2, content/style/budget ×1.
            </p>
          </div>
          <div className="meter-side">
            <div className={`meter-score ${tone}`}>
              <motion.span>{display}</motion.span>
            </div>
            <div className="meter-sub">
              {completeness.confirmed_blockers}/{completeness.total_blockers} blockers confirmed
            </div>
          </div>
        </div>

        <div
          className="meter-track"
          role="progressbar"
          aria-valuenow={Math.round(score)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Completeness ${score.toFixed(1)} percent`}
        >
          <div className={`meter-fill ${tone}`} style={{ transform: `scaleX(${score / 100})` }} />
        </div>

        {groups.length > 0 && (
          <div className="meter-groups">
            {groups.map((group) => (
              <div className="meter-group" key={group.label}>
                <div className="mg-label">{group.label}</div>
                <div className="mg-val">
                  {group.confirmed}/{group.total}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
