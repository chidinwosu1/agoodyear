import type { Activity, Checkin, ISODate, Milestone, PlanData, RecurringActivity, Goal } from "./types";
import { occurrences } from "./recurrence";

export type AgendaItem =
  | { kind: "activity"; date: ISODate; activity: Activity }
  | { kind: "habit"; date: ISODate; recurring: RecurringActivity }
  | { kind: "milestone"; date: ISODate; milestone: Milestone }
  | { kind: "checkin"; date: ISODate; checkin: Checkin }
  | { kind: "deadline"; date: ISODate; goal: Goal };

/** Everything that happens on the calendar between two dates (inclusive). Subtasks are shown under their parent. */
export function agenda(data: PlanData, from: ISODate, to: ISODate, opts: { includeInactive?: boolean } = {}): AgendaItem[] {
  const out: AgendaItem[] = [];
  for (const a of data.activities) {
    if (a.parent_activity_id || !a.scheduled_date) continue;
    if (!opts.includeInactive && (a.status === "canceled" || a.status === "deferred")) continue;
    if (a.scheduled_date >= from && a.scheduled_date <= to) out.push({ kind: "activity", date: a.scheduled_date, activity: a });
  }
  for (const r of data.recurring_activities) for (const d of occurrences(r, from, to)) out.push({ kind: "habit", date: d, recurring: r });
  for (const m of data.milestones) if (m.due_date && m.due_date >= from && m.due_date <= to) out.push({ kind: "milestone", date: m.due_date, milestone: m });
  for (const c of data.checkins) if (c.date >= from && c.date <= to) out.push({ kind: "checkin", date: c.date, checkin: c });
  for (const g of data.goals) if (g.target_date && g.target_date >= from && g.target_date <= to && g.status !== "deferred") out.push({ kind: "deadline", date: g.target_date, goal: g });
  const order = { checkin: 0, milestone: 1, deadline: 2, activity: 3, habit: 4 };
  return out.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind]);
}

export function itemId(i: AgendaItem): string {
  switch (i.kind) {
    case "activity": return `a:${i.activity.id}`;
    case "habit": return `h:${i.recurring.id}:${i.date}`;
    case "milestone": return `m:${i.milestone.id}`;
    case "checkin": return `c:${i.checkin.id}`;
    case "deadline": return `d:${i.goal.id}`;
  }
}
