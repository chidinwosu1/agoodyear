"use client";

import { useStore } from "./store";
import { goalFieldsFromWishlist, planMove } from "./planning";
import type { Activity, Goal, ISODate, MonthlyPlan, PlanTables, RecurringActivity, WeeklyPlan } from "./types";
import { toggleCompletion } from "./recurrence";
import { weekForDate } from "./dates";

const S = () => useStore.getState();

// ───────────── Wishlist ─────────────

/** Turns a wishlist item into a goal, carrying its title, notes and category over, and links the two. */
export function convertWishlistToGoal(itemId: string): Goal | null {
  const item = S().data.wishlist_items.find((w) => w.id === itemId);
  if (!item) return null;
  if (item.converted_goal_id) return S().data.goals.find((g) => g.id === item.converted_goal_id) ?? null;
  const goal = S().insert("goals", goalFieldsFromWishlist(item));
  if (goal) {
    S().patch("wishlist_items", item.id, { converted_goal_id: goal.id });
    S().toast(`"${goal.title}" is now a goal.`, "success");
  }
  return goal;
}

export function deleteCategory(categoryId: string) {
  const { data } = S();
  const ids = [categoryId, ...data.life_categories.filter((c) => c.parent_id === categoryId).map((c) => c.id)];
  const set = new Set(ids);
  for (const w of data.wishlist_items) if (w.category_id && set.has(w.category_id)) S().patch("wishlist_items", w.id, { category_id: null });
  for (const g of data.goals) if (g.category_id && set.has(g.category_id)) S().patch("goals", g.id, { category_id: null });
  S().remove("life_categories", ids);
}

// ───────────── Goals ─────────────

export function deleteGoal(goalId: string) {
  const { data } = S();
  // Children that are deleted with the goal
  S().remove("goal_themes", data.goal_themes.filter((x) => x.goal_id === goalId).map((x) => x.id));
  S().remove("goal_months", data.goal_months.filter((x) => x.goal_id === goalId).map((x) => x.id));
  const milestoneIds = data.milestones.filter((x) => x.goal_id === goalId).map((x) => x.id);
  // Links that are cleared (activities, prayers and reflections are kept as standalone)
  const clear = <K extends keyof PlanTables>(table: K, field: string, ids: string[] | string) => {
    const set = new Set(Array.isArray(ids) ? ids : [ids]);
    for (const row of data[table] as unknown as Record<string, unknown>[]) {
      if (set.has(row[field] as string)) S().patch(table, row.id as string, { [field]: null } as never);
    }
  };
  clear("activities", "milestone_id", milestoneIds);
  clear("recurring_activities", "milestone_id", milestoneIds);
  S().remove("milestones", milestoneIds);
  clear("activities", "goal_id", goalId);
  clear("recurring_activities", "goal_id", goalId);
  clear("weekly_plans", "goal_id", goalId);
  clear("checkins", "goal_id", goalId);
  clear("prayers", "goal_id", goalId);
  clear("reflections", "goal_id", goalId);
  clear("wishlist_items", "converted_goal_id", goalId);
  for (const g of data.goals) if (g.depends_on?.includes(goalId)) S().patch("goals", g.id, { depends_on: g.depends_on.filter((x) => x !== goalId) });
  S().remove("goals", goalId);
}

export function setGoalStatus(goal: Goal, status: Goal["status"]) {
  S().patch("goals", goal.id, {
    status,
    completed_at: status === "completed" ? new Date().toISOString() : null,
    deferred_to_year: status === "deferred" ? goal.deferred_to_year ?? (S().plan?.year ?? new Date().getFullYear()) + 1 : goal.deferred_to_year,
  });
}

export function setGoalThemes(goalId: string, themeIds: string[]) {
  const current = S().data.goal_themes.filter((gt) => gt.goal_id === goalId);
  const want = new Set(themeIds);
  S().remove("goal_themes", current.filter((gt) => !want.has(gt.theme_id)).map((gt) => gt.id));
  const have = new Set(current.map((gt) => gt.theme_id));
  S().insertMany("goal_themes", themeIds.filter((t) => !have.has(t)).map((theme_id) => ({ goal_id: goalId, theme_id })));
}

export function deleteTheme(themeId: string) {
  const { data } = S();
  S().remove("goal_themes", data.goal_themes.filter((gt) => gt.theme_id === themeId).map((gt) => gt.id));
  for (const mp of data.monthly_plans) if (mp.theme_id === themeId) S().patch("monthly_plans", mp.id, { theme_id: null });
  S().remove("themes", themeId);
}

// ───────────── Annual roadmap ─────────────

export function ensureMonthlyPlan(month: number): MonthlyPlan | null {
  const existing = S().data.monthly_plans.find((m) => m.month === month);
  return existing ?? S().insert("monthly_plans", { month });
}

/** Move (or add, if from is null) a goal on the roadmap. The goal row and its milestones/activities are untouched. */
export function moveGoalToMonth(goalId: string, fromMonth: number | null, toMonth: number | null) {
  const op = planMove(S().data.goal_months, goalId, fromMonth, toMonth);
  if (op.kind === "insert") {
    const isFirst = !S().data.goal_months.some((gm) => gm.month === op.month && gm.role === "primary");
    S().insert("goal_months", { goal_id: goalId, month: op.month, role: isFirst ? "primary" : "supporting", sort_order: 99 });
  } else if (op.kind === "update") {
    const hasPrimary = S().data.goal_months.some((gm) => gm.month === op.month && gm.role === "primary" && gm.id !== op.id);
    const row = S().data.goal_months.find((gm) => gm.id === op.id)!;
    S().patch("goal_months", op.id, { month: op.month, role: hasPrimary && row.role === "primary" ? "supporting" : row.role });
    // Milestones that lived in the old month travel with the goal.
    for (const m of S().data.milestones) if (m.goal_id === goalId && m.month === fromMonth && !m.completed) S().patch("milestones", m.id, { month: op.month, due_date: null });
  } else if (op.kind === "delete") {
    S().remove("goal_months", op.id);
  }
  const goal = S().data.goals.find((g) => g.id === goalId);
  if (goal && toMonth != null && (goal.status === "idea" || goal.status === "deferred")) S().patch("goals", goalId, { status: "not_started", deferred_to_year: null });
}

export function setPrimaryForMonth(month: number, goalId: string) {
  for (const gm of S().data.goal_months.filter((x) => x.month === month)) {
    const role = gm.goal_id === goalId ? "primary" : "supporting";
    if (gm.role !== role) S().patch("goal_months", gm.id, { role });
  }
}

export function deferGoalToNextYear(goalId: string) {
  const year = (S().plan?.year ?? new Date().getFullYear()) + 1;
  S().remove("goal_months", S().data.goal_months.filter((gm) => gm.goal_id === goalId).map((gm) => gm.id));
  S().patch("goals", goalId, { status: "deferred", deferred_to_year: year });
  S().toast(`Saved for ${year}. Nothing is lost — you can bring it back anytime.`, "info");
}

// ───────────── Weekly planning & activities ─────────────

export function ensureWeeklyPlan(weekStart: ISODate, month: number): WeeklyPlan | null {
  const existing = S().data.weekly_plans.find((w) => w.week_start === weekStart);
  return existing ?? S().insert("weekly_plans", { week_start: weekStart, month });
}

export function toggleActivity(a: Activity) {
  const done = a.status !== "done";
  S().patch("activities", a.id, { status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null });
  if (done) {
    const goal = a.goal_id ? S().data.goals.find((g) => g.id === a.goal_id) : null;
    if (goal && (goal.status === "not_started" || goal.status === "idea")) S().patch("goals", goal.id, { status: "in_progress" });
  }
}

export function rescheduleActivity(a: Activity, date: ISODate | null) {
  const fields: Partial<Activity> = { scheduled_date: date };
  if (a.status === "deferred" || a.status === "canceled") fields.status = "todo";
  S().patch("activities", a.id, fields);
  for (const sub of S().data.activities.filter((x) => x.parent_activity_id === a.id && x.scheduled_date === a.scheduled_date)) S().patch("activities", sub.id, { scheduled_date: date });
}

export function deleteActivity(id: string) {
  const subs = S().data.activities.filter((a) => a.parent_activity_id === id).map((a) => a.id);
  S().remove("activities", [...subs, id]);
}

export function toggleRecurring(r: RecurringActivity, date: ISODate) {
  S().patch("recurring_activities", r.id, { completions: toggleCompletion(r, date) });
}

export function skipRecurring(r: RecurringActivity, date: ISODate) {
  S().patch("recurring_activities", r.id, { skipped: [...new Set([...r.skipped, date])] });
}

export function monthForDate(date: ISODate): number {
  return weekForDate(date).month;
}
