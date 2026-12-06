"use client";

import { SlotResult, PointStatus, STATUS_COLORS, STATUS_ICONS, SLOT_CATEGORIES } from "@/lib/types";

interface PointsPanelProps {
  slots: SlotResult[];
  onHighlightQuote: (quote: string | null) => void;
  highlightedQuote: string | null;
}

export function PointsPanel({ slots, onHighlightQuote, highlightedQuote }: PointsPanelProps) {
  const confirmed = slots.filter((s) => s.status === "Confirmed");
  const unclear = slots.filter((s) => s.status === "Unclear");
  const missing = slots.filter((s) => s.status === "Missing");

  const renderSlotCard = (slot: SlotResult, index: number) => {
    const isHighlighted = slot.quote && highlightedQuote === slot.quote;
    const cat = SLOT_CATEGORIES[slot.category];

    return (
      <div
        key={`${slot.id}-${index}`}
        className={`p-3 rounded-lg border transition-all ${
          STATUS_COLORS[slot.status]
        } ${isHighlighted ? "ring-2 ring-yellow-400 shadow-lg" : ""}`}
        onClick={() => onHighlightQuote(slot.quote || null)}
      >
        <div className="flex items-start gap-2">
          <span className="text-lg flex-shrink-0">{STATUS_ICONS[slot.status]}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-gray-900 dark:text-white truncate">{slot.name}</span>
              {slot.blocker && (
                <span className="flex-shrink-0 px-1.5 py-0.5 text-xs bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 rounded">Blocker</span>
              )}
              <span className={`flex-shrink-0 px-1.5 py-0.5 text-xs rounded ${cat.color}`}>
                {cat.label}
              </span>
            </div>
            {slot.quote && (
              <p className="text-sm text-gray-600 dark:text-gray-300 italic truncate">
                "{slot.quote}"
              </p>
            )}
            {slot.explanation && !slot.quote && (
              <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                {slot.explanation}
              </p>
            )}
            {!slot.quote && !slot.explanation && (
              <p className="text-sm text-gray-400 dark:text-gray-500 italic">
                No matching quote found
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const Column = ({ title, slots, color, icon }: { 
    title: string; 
    slots: SlotResult[]; 
    color: string; 
    icon: string;
  }) => (
    <div className="flex-1 flex flex-col min-w-0">
      <div className={`p-3 rounded-t-lg ${color}`}>
        <h3 className="font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
          <span>{icon}</span>
          {title} ({slots.length})
        </h3>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50 dark:bg-gray-800/50">
        {slots.length === 0 ? (
          <p className="text-gray-400 dark:text-gray-500 text-center py-8 text-sm">
            No {title.toLowerCase()} points
          </p>
        ) : (
          slots.map((slot, i) => renderSlotCard(slot, i))
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="font-semibold text-gray-900 dark:text-white">Extracted Points</h2>
        <p className="text-sm text-gray-500 mt-1">
          Click a point to highlight its quote in the original request
        </p>
      </div>
      <div className="flex-1 flex overflow-hidden">
        <Column
          title="Confirmed"
          slots={confirmed}
          color="bg-green-50 dark:bg-green-900/20"
          icon="✓"
        />
        <div className="w-px bg-gray-200 dark:bg-gray-700" />
        <Column
          title="Unclear"
          slots={unclear}
          color="bg-yellow-50 dark:bg-yellow-900/20"
          icon="?"
        />
        <div className="w-px bg-gray-200 dark:bg-gray-700" />
        <Column
          title="Missing"
          slots={missing}
          color="bg-gray-50 dark:bg-gray-900/20"
          icon="✗"
        />
      </div>
    </div>
  );
}