import type { Activity, Goal, GoalMonth, ISODate, Milestone, PlanData, RecurringActivity } from "./types";
import { occurrences } from "./recurrence";

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * Goal achievement (not activity completion):
 * - measurable: actual vs. target
 * - milestone: completed milestones / milestones
 * - qualitative: the user's own assessment
 * A goal marked completed is always 100%.
 */
export function goalProgress(goal: Goal, milestones: Milestone[]): number {
  if (goal.status === "completed") return 100;
  switch (goal.progress_type) {
    case "measurable": {
      const target = Number(goal.target_value);
      if (!target) return 0;
      return clamp((Number(goal.current_value ?? 0) / target) * 100);
    }
    case "milestone": {
      const ms = milestones.filter((m) => m.goal_id === goal.id);
      if (!ms.length) return clamp(goal.manual_progress);
      return clamp((ms.filter((m) => m.completed).length / ms.length) * 100);
    }
    default:
      return clamp(goal.manual_progress);
  }
}

export interface ActivityStats {
  total: number;
  done: number;
  percent: number;
}

/** Activity completion, counted separately from goal achievement. Canceled/deferred items are not counted against the user. */
export function activityStats(activities: Activity[], recurring: RecurringActivity[] = [], range?: { from: ISODate; to: ISODate }): ActivityStats {
  const inRange = (d: ISODate | null) => !range || (!!d && d >= range.from && d <= range.to);
  const relevant = activities.filter((a) => a.status !== "canceled" && a.status !== "deferred" && inRange(a.scheduled_date ?? a.due_date));
  let total = relevant.length;
  let done = relevant.filter((a) => a.status === "done").length;
  if (range) {
    for (const r of recurring) {
      const occ = occurrences(r, range.from, range.to);
      total += occ.length;
      done += occ.filter((d) => r.completions.includes(d)).length;
    }
  }
  return { total, done, percent: total ? clamp((done / total) * 100) : 0 };
}

export interface YearSummary {
  total: number;
  completed: number;
  inProgress: number;
  deferred: number;
  averageProgress: number;
  completionPercent: number;
}

export function yearSummary(data: Pick<PlanData, "goals" | "milestones">): YearSummary {
  const active = data.goals.filter((g) => g.status !== "idea");
  const total = active.length;
  const completed = active.filter((g) => g.status === "completed").length;
  const inProgress = active.filter((g) => g.status === "in_progress").length;
  const deferred = active.filter((g) => g.status === "deferred").length;
  const counted = active.filter((g) => g.status !== "deferred");
  const averageProgress = counted.length ? clamp(counted.reduce((s, g) => s + goalProgress(g, data.milestones), 0) / counted.length) : 0;
  return { total, completed, inProgress, deferred, averageProgress, completionPercent: total ? clamp((completed / total) * 100) : 0 };
}

export function progressBy<K extends string>(
  goals: Goal[],
  milestones: Milestone[],
  keyOf: (g: Goal) => K[] | K | null,
): Map<K, { count: number; progress: number }> {
  const acc = new Map<K, { count: number; sum: number }>();
  for (const g of goals) {
    if (g.status === "idea" || g.status === "deferred") continue;
    const raw = keyOf(g);
    const keys = raw == null ? [] : Array.isArray(raw) ? raw : [raw];
    for (const k of keys) {
      const cur = acc.get(k) ?? { count: 0, sum: 0 };
      cur.count++;
      cur.sum += goalProgress(g, milestones);
      acc.set(k, cur);
    }
  }
  return new Map([...acc].map(([k, v]) => [k, { count: v.count, progress: clamp(v.sum / v.count) }]));
}

export function monthProgress(month: number, data: Pick<PlanData, "goals" | "goal_months" | "milestones">): number {
  const ids = new Set(data.goal_months.filter((gm: GoalMonth) => gm.month === month).map((gm) => gm.goal_id));
  const ms = data.milestones.filter((m) => m.month === month);
  const goals = data.goals.filter((g) => ids.has(g.id));
  if (ms.length) return clamp((ms.filter((m) => m.completed).length / ms.length) * 100);
  if (!goals.length) return 0;
  return clamp(goals.reduce((s, g) => s + goalProgress(g, data.milestones), 0) / goals.length);
}
