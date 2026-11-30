import { describe, expect, it } from "vitest";
import { makeRow } from "@/lib/defaults";
import { dependencyConflicts, goalFieldsFromWishlist, monthWorkload, parseMeasurable, planMove, priorityScore, recommendedGroup, rerank, suggestThemes } from "@/lib/planning";
import { buildDemoPlan } from "@/lib/demo";
import { rulesProvider } from "@/lib/assistant";

const P = "plan";

describe("wishlist → goal", () => {
  it("carries title, notes and category without re-entry, and detects measurable targets", () => {
    const w = makeRow("wishlist_items", P, { title: "Save $10,000", notes: "Emergency fund", category_id: "cat1" });
    const g = goalFieldsFromWishlist(w);
    expect(g).toMatchObject({ title: "Save $10,000", description: "Emergency fund", category_id: "cat1", wishlist_item_id: w.id, progress_type: "measurable", target_value: 10000, unit: "$" });
  });
  it("parses common measurable phrasings", () => {
    expect(parseMeasurable("Save $5k")).toEqual({ value: 5000, unit: "$" });
    expect(parseMeasurable("Read 12 books")).toEqual({ value: 12, unit: "books" });
    expect(parseMeasurable("Grow closer to God")).toBeNull();
  });
});

describe("prioritization", () => {
  it("scores and recommends, but only as a suggestion", () => {
    expect(priorityScore({})).toBeNull();
    expect(recommendedGroup({ importance: 5, urgency: 5, impact: 5, readiness: 4, resources: 4 })).toBe("must");
    expect(recommendedGroup({ importance: 1, urgency: 1, impact: 2, readiness: 2, resources: 1 })).toBe("later");
  });
  it("rerank returns only changed rows", () => {
    const a = makeRow("goals", P, { title: "a", priority_group: "must", priority_rank: 0 });
    const b = makeRow("goals", P, { title: "b", priority_group: "must", priority_rank: 1 });
    expect(rerank([a, b], "must", [a.id, b.id])).toEqual([]);
    expect(rerank([a, b], "must", [b.id, a.id])).toHaveLength(2);
  });
});

describe("annual roadmap", () => {
  it("moving a goal updates the same goal_months row (persistent id)", () => {
    const gm = makeRow("goal_months", P, { goal_id: "g1", month: 2 });
    expect(planMove([gm], "g1", 2, 5)).toEqual({ kind: "update", id: gm.id, month: 5 });
    expect(planMove([gm], "g1", null, 3)).toEqual({ kind: "insert", month: 3 });
    expect(planMove([gm], "g1", 2, null)).toEqual({ kind: "delete", id: gm.id });
    expect(planMove([gm], "g1", 2, 2)).toEqual({ kind: "none" });
  });
  it("warns when too many high-effort goals share a month", () => {
    const goals = [1, 2, 3].map((i) => makeRow("goals", P, { title: `g${i}`, effort: "high" }));
    const gms = goals.map((g) => makeRow("goal_months", P, { goal_id: g.id, month: 4 }));
    const load = monthWorkload(4, goals, gms);
    expect(load.level).toBe("overloaded");
    expect(load.warning).toMatch(/high-effort/);
    expect(monthWorkload(5, goals, gms).level).toBe("open");
  });
  it("flags dependencies scheduled after the goal that needs them", () => {
    const save = makeRow("goals", P, { title: "Save" });
    const biz = makeRow("goals", P, { title: "Biz", depends_on: [save.id] });
    const gms = [makeRow("goal_months", P, { goal_id: save.id, month: 6 }), makeRow("goal_months", P, { goal_id: biz.id, month: 3 })];
    expect(dependencyConflicts([save, biz], gms)).toEqual([{ goalId: biz.id, dependsOnId: save.id }]);
  });
});

describe("themes", () => {
  it("suggests themes from wishlist text", () => {
    const s = suggestThemes([{ title: "Save $10,000", notes: null }, { title: "Run a 5K", notes: null }, { title: "Pray every morning", notes: null }]);
    expect(s.map((x) => x.name)).toEqual(expect.arrayContaining(["Financial freedom", "Physical wellness", "Spiritual foundation"]));
  });
});

describe("demo data", () => {
  it("is coherent: 20+ wishlist items, linked goals, valid references", () => {
    const { data } = buildDemoPlan("p", 2027, "2027-05-12");
    expect(data.wishlist_items.length).toBeGreaterThanOrEqual(20);
    const goalIds = new Set(data.goals.map((g) => g.id));
    for (const w of data.wishlist_items) if (w.converted_goal_id) expect(goalIds.has(w.converted_goal_id)).toBe(true);
    for (const gm of data.goal_months) expect(goalIds.has(gm.goal_id)).toBe(true);
    for (const m of data.milestones) expect(goalIds.has(m.goal_id)).toBe(true);
    for (const a of data.activities) if (a.goal_id) expect(goalIds.has(a.goal_id)).toBe(true);
    for (let m = 1; m <= 12; m++) expect(data.goal_months.filter((gm) => gm.month === m && gm.role === "primary")).toHaveLength(1);
  });
});

describe("planning assistant", () => {
  it("produces a preview that maps goals to months with milestones and weekly activities, without mutating input", async () => {
    const goals = [
      makeRow("goals", P, { title: "Save $10,000", priority_group: "must", effort: "medium" }),
      makeRow("goals", P, { title: "Start a business", priority_group: "important", effort: "high", cost: 5000 }),
      makeRow("goals", P, { title: "Exercise consistently", priority_group: "important" }),
    ];
    const snapshot = JSON.stringify(goals);
    const preview = await rulesProvider.generate({
      year: 2027, goals, milestones: [], goalMonths: [], variant: 0,
      constraints: { hoursPerWeek: 8, budget: 2000, commitments: "", importantDates: [], pace: "steady", priorities: "", startMonth: 1 },
    });
    expect(JSON.stringify(goals)).toBe(snapshot);
    expect(preview.suggestions).toHaveLength(3);
    const save = preview.suggestions.find((s) => s.goalTitle.startsWith("Save"))!;
    expect(save.primaryMonth).toBe(2);
    expect(save.activities.map((a) => a.title)).toContain("Automate savings transfers");
    const biz = preview.suggestions.find((s) => s.goalTitle.startsWith("Start"))!;
    expect(biz.warnings.join(" ")).toMatch(/budget/);
    expect(new Set(preview.suggestions.map((s) => s.primaryMonth)).size).toBe(3);
  });
});
