"use client";

import { CompletenessScore } from "@/lib/types";

interface CompletenessMeterProps {
  completeness: CompletenessScore;
}

export function CompletenessMeter({ completeness }: CompletenessMeterProps) {
  const score = completeness.score;

  const getScoreColor = (s: number) => {
    if (s >= 70) return "text-green-600 dark:text-green-400";
    if (s >= 40) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getScoreBg = (s: number) => {
    if (s >= 70) return "bg-green-500";
    if (s >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-gray-900 dark:text-white">Completeness Score</h2>
        <div className="text-right">
          <div className={`${getScoreColor(score)} text-3xl font-bold`}>
            {score.toFixed(1)}%
          </div>
          <div className="text-sm text-gray-500">
            {completeness.confirmed_blockers}/{completeness.total_blockers} blockers confirmed
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-4">
        <div
          className={`${getScoreBg(score)} h-full rounded-full transition-all duration-500`}
          style={{ width: `${score}%` }}
        />
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="text-blue-800 dark:text-blue-200 font-medium">Scope</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {completeness.confirmed_scope}/{completeness.total_scope}
          </div>
        </div>
        <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
          <div className="text-red-800 dark:text-red-200 font-medium">Deadline</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {completeness.confirmed_deadline}/{completeness.total_deadline}
          </div>
        </div>
        <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
          <div className="text-green-800 dark:text-green-200 font-medium">Content</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {completeness.confirmed_content}/{completeness.total_content}
          </div>
        </div>
        <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
          <div className="text-purple-800 dark:text-purple-200 font-medium">Style</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {completeness.confirmed_style}/{completeness.total_style}
          </div>
        </div>
      </div>
    </div>
  );
}