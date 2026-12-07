import { describe, expect, it } from "vitest";
import { buildDiff, buildVersionDiff, diffSlots } from "./diff";
import { PointStatus, SlotResult } from "./types";

function slot(id: string, name: string, status: PointStatus, rank = 1, blocker = true): SlotResult {
  return {
    id,
    name,
    status,
    quote: null,
    explanation: "",
    question: null,
    blocker,
    rank,
    category: "scope",
    quote_start: null,
    quote_end: null,
    source: null,
  };
}

const before = [
  slot("deliverables", "Deliverables", "Confirmed", 1),
  slot("pages", "Pages", "Unclear", 2),
  slot("budget", "Budget", "Missing", 3, false),
];

describe("diff", () => {
  it("reports the slot verdicts that flipped", () => {
    const after = [
      slot("deliverables", "Deliverables", "Confirmed", 1),
      slot("pages", "Pages", "Confirmed", 2),
      slot("budget", "Budget", "Missing", 3, false),
    ];
    const diff = buildDiff(before, after, "Five pages, budget is fine.");
    expect(diff.changes).toEqual([{ id: "pages", name: "Pages", before: "Unclear", after: "Confirmed" }]);
  });

  it("keeps the answers with the follow-up diff", () => {
    const diff = buildDiff(before, before, "The answers");
    expect(diff.answers).toBe("The answers");
  });

  it("counts the confirmed slots", () => {
    const after = [slot("deliverables", "Deliverables", "Confirmed", 1), slot("pages", "Pages", "Confirmed", 2)];
    expect(diffSlots(before, after).confirmedDelta).toBe(1);
  });

  it("lists what is still open, blockers first", () => {
    const open = diffSlots(before, before).stillOpen;
    expect(open.map((item) => item.name)).toEqual(["Pages", "Budget"]);
    expect(open[0].blocker).toBe(true);
  });

  it("leaves the answers empty for a version comparison", () => {
    const diff = buildVersionDiff(before, before);
    expect(diff.answers).toBe("");
    expect(diff.changes).toEqual([]);
    expect(diff.confirmedDelta).toBe(0);
  });

  it("ignores slots that were not present before", () => {
    const after = [...before, slot("hosting", "Hosting", "Missing", 4, false)];
    expect(diffSlots(before, after).changes).toEqual([]);
  });
});
