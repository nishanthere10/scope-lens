/**
 * Slot-verdict diffs.
 *
 * One implementation, two callers: the follow-up merge (paste the client's
 * answers, re-analyse, show what changed) and the version history (compare
 * two saved analyses of a project). Keeping them in one place is what
 * stops the two from drifting apart.
 */

import { PointStatus, SlotResult } from "@/lib/types";

export type SlotChange = {
  id: string;
  name: string;
  before: PointStatus;
  after: PointStatus;
};

export type OpenSlot = {
  id: string;
  name: string;
  blocker: boolean;
};

export type FollowupDiff = {
  /** The answers that were merged. Empty for a version comparison. */
  answers: string;
  changes: SlotChange[];
  stillOpen: OpenSlot[];
  confirmedDelta: number;
};

function confirmedCount(slots: SlotResult[]): number {
  return slots.filter((slot) => slot.status === "Confirmed").length;
}

/** The part of a diff that does not depend on where it came from. */
export function diffSlots(before: SlotResult[], after: SlotResult[]): Omit<FollowupDiff, "answers"> {
  const previous = new Map(before.map((slot) => [slot.id, slot]));
  const changes: SlotChange[] = [];
  after.forEach((slot) => {
    const prev = previous.get(slot.id);
    if (prev && prev.status !== slot.status) {
      changes.push({ id: slot.id, name: slot.name, before: prev.status, after: slot.status });
    }
  });

  return {
    changes,
    stillOpen: after
      .filter((slot) => slot.status !== "Confirmed")
      .sort((a, b) => Number(b.blocker) - Number(a.blocker) || a.rank - b.rank)
      .map((slot) => ({ id: slot.id, name: slot.name, blocker: slot.blocker })),
    confirmedDelta: confirmedCount(after) - confirmedCount(before),
  };
}

/** Diff the slot verdicts before and after a follow-up merge. */
export function buildDiff(before: SlotResult[], after: SlotResult[], answers: string): FollowupDiff {
  return { answers, ...diffSlots(before, after) };
}

/** Diff two saved versions of a project. */
export function buildVersionDiff(before: SlotResult[], after: SlotResult[]): FollowupDiff {
  return { answers: "", ...diffSlots(before, after) };
}
