"use client";

import { useState, type ReactNode } from "react";
import { motion, type Variants } from "framer-motion";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  SparklesIcon,
  XIcon,
} from "@/components/icons";
import {
  ExtractedPoint,
  Highlight,
  PointStatus,
  SLOT_CATEGORIES,
  SlotResult,
} from "@/lib/types";

interface PointsPanelProps {
  slots: SlotResult[];
  points: ExtractedPoint[];
  onHighlight: (highlight: Highlight | null) => void;
  onAskQuestion?: (slotId: string) => void;
  highlightedQuote: string | null;
}

interface Card {
  key: string;
  slotId?: string;
  name: string;
  status: PointStatus;
  quote?: string | null;
  explanation?: string | null;
  question?: string | null;
  blocker?: boolean;
  tag?: string;
  start?: number | null;
  end?: number | null;
  source?: string | null;
}

function slotCard(slot: SlotResult): Card {
  return {
    key: `slot-${slot.id}`,
    slotId: slot.id,
    name: slot.name,
    status: slot.status,
    quote: slot.quote,
    explanation: slot.explanation,
    question: slot.question,
    blocker: slot.blocker,
    tag: SLOT_CATEGORIES[slot.category]?.label,
    start: slot.quote_start,
    end: slot.quote_end,
    source: slot.source,
  };
}

function pointCard(point: ExtractedPoint, index: number): Card {
  return {
    key: `point-${index}-${point.quote}`,
    name: "Vague wording",
    status: point.status,
    quote: point.quote,
    explanation: point.explanation,
    tag: "Lexicon",
    start: point.quote_start,
    end: point.quote_end,
  };
}

const STATUS_CLASS: Record<PointStatus, string> = {
  Confirmed: "st-confirmed",
  Unclear: "st-unclear",
  Missing: "st-missing",
};
const STATUS_ICON: Record<PointStatus, ReactNode> = {
  Confirmed: <CheckIcon size={14} />,
  Unclear: <AlertCircleIcon size={14} />,
  Missing: <XIcon size={14} />,
};

/** Cards fade in with a short stagger when a result set lands (opacity only;
 *  the CSS transition still owns hover transforms). */
const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
const itemVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] } },
};

function Column({
  title,
  status,
  cards,
  onHighlight,
  onAskQuestion,
  highlightedQuote,
}: {
  title: string;
  status: PointStatus;
  cards: Card[];
  onHighlight: (highlight: Highlight | null) => void;
  onAskQuestion?: (slotId: string) => void;
  highlightedQuote: string | null;
}) {
  return (
    <div className="points-col">
      <h3 className="points-col-head">
        <span aria-hidden="true">{STATUS_ICON[status]}</span>
        {title}
        <span className="points-count">{cards.length}</span>
      </h3>
      <motion.div
        className="points-list slim-scroll"
        variants={listVariants}
        initial="hidden"
        animate="show"
      >
        {cards.length === 0 ? (
          <p className="points-empty">Nothing here</p>
        ) : (
          cards.map((card) => {
            const selected = Boolean(card.quote && highlightedQuote === card.quote);
            const canAsk = Boolean(!card.quote && card.slotId && card.question && onAskQuestion);
            const body = (
              <>
                <span className="point-name">
                  {card.name}
                  {card.blocker && <span className="point-tag blocker">Blocker</span>}
                  {card.source === "model" && (
                    <span className="point-tag ai">
                      <SparklesIcon size={11} /> AI
                    </span>
                  )}
                  {card.tag && <span className="point-tag lexicon">{card.tag}</span>}
                </span>
                {card.quote ? (
                  <span className="point-quote">“{card.quote}”</span>
                ) : (
                  <span className="point-quote none">
                    {card.explanation || "Not mentioned in the request"}
                  </span>
                )}
                {card.quote && card.explanation && <span className="point-expl">{card.explanation}</span>}
                {canAsk && (
                  <span className="point-ask">
                    Ask the client <ArrowRightIcon size={12} />
                  </span>
                )}
              </>
            );
            if (!card.quote && !canAsk) {
              return (
                <motion.div
                  key={card.key}
                  variants={itemVariants}
                  className={`point-card static ${STATUS_CLASS[card.status]}`}
                >
                  {body}
                </motion.div>
              );
            }
            if (canAsk) {
              return (
                <motion.button
                  key={card.key}
                  type="button"
                  variants={itemVariants}
                  onClick={() => onAskQuestion?.(card.slotId as string)}
                  className={`point-card ask pressable ${STATUS_CLASS[card.status]}`}
                  aria-label={`Show the question that closes ${card.name}`}
                >
                  {body}
                </motion.button>
              );
            }
            return (
              <motion.button
                key={card.key}
                type="button"
                variants={itemVariants}
                onClick={() => onHighlight({ quote: card.quote as string, start: card.start ?? null, end: card.end ?? null })}
                className={`point-card pressable ${STATUS_CLASS[card.status]}${selected ? " selected" : ""}`}
                aria-pressed={selected}
              >
                {body}
              </motion.button>
            );
          })
        )}
      </motion.div>
    </div>
  );
}

export function PointsPanel({
  slots,
  points,
  onHighlight,
  onAskQuestion,
  highlightedQuote,
}: PointsPanelProps) {
  const slottedIds = new Set(slots.map((slot) => slot.id));
  const slotQuotes = new Set(
    slots.map((slot) => (slot.quote ?? "").trim().toLowerCase()).filter(Boolean),
  );
  // A lexicon hit that already explains a slot verdict is not a second card;
  // the left-column Vague language panel still lists every flag.
  const unslotted = points.filter(
    (point) =>
      point.status !== "Missing" &&
      (!point.slot_id || !slottedIds.has(point.slot_id)) &&
      !(point.quote && slotQuotes.has(point.quote.trim().toLowerCase())),
  );

  const cards = slots.map(slotCard);
  const confirmed = cards.filter((card) => card.status === "Confirmed");
  const unclear = [
    ...cards.filter((card) => card.status === "Unclear"),
    ...unslotted.filter((point) => point.status === "Unclear").map(pointCard),
  ];
  const missing = cards.filter((card) => card.status === "Missing");

  const [copied, setCopied] = useState(false);
  const copyableQuotes = [
    ...slots.filter((s) => s.quote && (s.status === "Confirmed" || s.status === "Unclear")).map((s) => s.quote as string),
    ...unslotted.filter((p) => p.quote).map((p) => p.quote),
  ];
  const copyQuotes = async () => {
    const text = Array.from(new Set(copyableQuotes)).join("\n");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="panel" aria-label="Extracted points">
      <div className="panel-head">
        <div>
          <h3>Extracted points</h3>
          <p className="panel-sub">Select a point to highlight its exact quote in the original request.</p>
        </div>
        <button
          type="button"
          className="btn-copy btn-sm pressable ink"
          onClick={copyQuotes}
          disabled={!copyableQuotes.length}
        >
          {copied ? "Copied ✓" : <><CopyIcon size={14} /> Copy quotes</>}        </button>
      </div>
      <div className="points-grid">
        <Column title="Confirmed" status="Confirmed" cards={confirmed} onHighlight={onHighlight} onAskQuestion={onAskQuestion} highlightedQuote={highlightedQuote} />
        <Column title="Unclear" status="Unclear" cards={unclear} onHighlight={onHighlight} onAskQuestion={onAskQuestion} highlightedQuote={highlightedQuote} />
        <Column title="Missing" status="Missing" cards={missing} onHighlight={onHighlight} onAskQuestion={onAskQuestion} highlightedQuote={highlightedQuote} />
      </div>
    </section>
  );
}
