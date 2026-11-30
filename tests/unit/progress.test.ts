import { describe, expect, it } from "vitest";
import { makeRow } from "@/lib/defaults";
import { activityStats, goalProgress, yearSummary } from "@/lib/progress";
import { occurrences } from "@/lib/recurrence";

const P = "plan";

describe("goal progress", () => {
  it("measurable goals use actual vs target", () => {
    const g = makeRow("goals", P, { title: "Save $10,000", progress_type: "measurable", target_value: 10000, current_value: 2500 });
    expect(goalProgress(g, [])).toBe(25);
    expect(goalProgress({ ...g, current_value: 12000 }, [])).toBe(100);
  });
  it("milestone goals use completed milestones", () => {
    const g = makeRow("goals", P, { title: "Get promoted", progress_type: "milestone" });
    const ms = [true, false, false, true].map((completed, i) => makeRow("milestones", P, { goal_id: g.id, title: `m${i}`, completed }));
    expect(goalProgress(g, ms)).toBe(50);
  });
  it("qualitative goals use the user's own assessment", () => {
    const g = makeRow("goals", P, { title: "Grow closer to God", progress_type: "qualitative", manual_progress: 35 });
    expect(goalProgress(g, [])).toBe(35);
  });
  it("completing all activities does not complete the goal", () => {
    const g = makeRow("goals", P, { title: "Run a 5K", progress_type: "qualitative", manual_progress: 10 });
    const acts = [makeRow("activities", P, { title: "a", goal_id: g.id, status: "done" })];
    expect(activityStats(acts).percent).toBe(100);
    expect(goalProgress(g, [])).toBe(10);
  });
  it("incomplete activities never mark a goal failed; canceled/deferred are not counted", () => {
    const acts = ["done", "todo", "canceled", "deferred"].map((status) => makeRow("activities", P, { title: status, status: status as never }));
    expect(activityStats(acts)).toEqual({ total: 2, done: 1, percent: 50 });
  });
  it("year summary ignores ideas and counts deferred separately", () => {
    const goals = [
      makeRow("goals", P, { title: "a", status: "completed" }),
      makeRow("goals", P, { title: "b", status: "in_progress" }),
      makeRow("goals", P, { title: "c", status: "deferred" }),
      makeRow("goals", P, { title: "d", status: "idea" }),
    ];
    const s = yearSummary({ goals, milestones: [] });
    expect(s).toMatchObject({ total: 3, completed: 1, inProgress: 1, deferred: 1 });
  });
});

describe("recurrence", () => {
  it("expands weekly Mon/Wed/Fri habits and honors skips", () => {
    const r = makeRow("recurring_activities", P, { title: "Workout", frequency: "weekly", weekdays: [1, 3, 5], start_date: "2027-03-01", skipped: ["2027-03-03"] });
    expect(occurrences(r, "2027-03-01", "2027-03-07")).toEqual(["2027-03-01", "2027-03-05"]);
  });
  it("monthly habits clamp to the last day of short months", () => {
    const r = makeRow("recurring_activities", P, { title: "Budget review", frequency: "monthly", start_date: "2027-01-31" });
    expect(occurrences(r, "2027-02-01", "2027-03-31")).toEqual(["2027-02-28", "2027-03-31"]);
  });
  it("activity stats include recurring occurrences inside a range", () => {
    const r = makeRow("recurring_activities", P, { title: "Pray", frequency: "daily", start_date: "2027-01-01", completions: ["2027-01-01", "2027-01-02"] });
    expect(activityStats([], [r], { from: "2027-01-01", to: "2027-01-04" })).toEqual({ total: 4, done: 2, percent: 50 });
  });
});
