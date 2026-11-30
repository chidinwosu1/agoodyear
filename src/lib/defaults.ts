import type { AnnualPlan, PlanTables, Profile, TableName } from "./types";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // RFC4122 v4 fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const now = () => new Date().toISOString();

const TABLE_DEFAULTS: { [K in TableName]: Omit<PlanTables[K], "id" | "plan_id" | "created_at" | "updated_at"> } = {
  life_categories: { parent_id: null, name: "", description: null, is_custom: true, sort_order: 0 },
  wishlist_items: { category_id: null, title: "", notes: null, image_url: null, sort_order: 0, converted_goal_id: null },
  themes: { name: "", description: null, color: null, sort_order: 0 },
  goals: {
    wishlist_item_id: null, category_id: null, partner_id: null, title: "", description: null, why: null,
    desired_outcome: null, success_criteria: null, target_date: null, effort: "medium", cost: null, resources: null,
    dependencies: null, depends_on: [], priority_group: "unsorted", priority_rank: 0, status: "not_started",
    progress_type: "milestone", target_value: null, current_value: null, unit: null, manual_progress: 0,
    scripture_ref: null, scripture_text: null, prayer: null, focus_answers: {}, scores: {}, deferred_to_year: null, completed_at: null,
  },
  goal_themes: { goal_id: "", theme_id: "" },
  monthly_plans: { month: 1, theme_id: null, theme_text: null, why: null, scripture_ref: null, scripture_text: null, prayer: null, checkin_partner_id: null, checkin_date: null },
  goal_months: { goal_id: "", month: 1, role: "supporting", sort_order: 0 },
  milestones: { goal_id: "", title: "", month: null, due_date: null, completed: false, completed_at: null, sort_order: 0 },
  weekly_plans: { week_start: "", month: 1, focus: null, outcome: null, goal_id: null, accountability_note: null, checkin_date: null },
  activities: {
    goal_id: null, milestone_id: null, parent_activity_id: null, title: "", description: null, scheduled_date: null, due_date: null,
    duration_minutes: null, priority: "medium", status: "todo", notes: null, is_priority: false, completed_at: null, sort_order: 0,
  },
  recurring_activities: {
    goal_id: null, milestone_id: null, title: "", description: null, frequency: "weekly", weekdays: [], start_date: "", end_date: null,
    duration_minutes: null, is_habit: true, completions: [], skipped: [],
  },
  accountability_partners: { name: "", contact: null, support: null, frequency: "monthly", notes: null },
  checkins: { partner_id: "", goal_id: null, date: "", notes: null, completed: false },
  prayers: { goal_id: null, title: null, body: "", answered: false, answered_note: null, answered_at: null },
  reflections: { kind: "journal", period_key: null, goal_id: null, scripture_ref: null, title: null, body: null, answers: {} },
  notifications: { key: "", kind: "", dismissed_at: null, snoozed_until: null },
};

export function makeRow<K extends TableName>(table: K, planId: string, fields: Partial<PlanTables[K]>): PlanTables[K] {
  const t = now();
  return { ...TABLE_DEFAULTS[table], id: uid(), plan_id: planId, created_at: t, updated_at: t, ...fields } as PlanTables[K];
}

export function makePlan(year: number, fields: Partial<AnnualPlan> = {}): AnnualPlan {
  const t = now();
  return {
    id: uid(), year, vision: null, word_of_year: null, scripture_ref: null, scripture_text: null, good_year_answer: null,
    focus_areas: [], core_values: [], onboarding_step: 0, onboarding_complete: false, created_at: t, updated_at: t, ...fields,
  };
}

export function defaultProfile(id: string, firstName: string | null, timezone: string): Profile {
  return {
    id, first_name: firstName, timezone, color_mode: "system", ai_consent: false, active_plan_id: null, journey: "faith", trial_started_at: new Date().toISOString(),
    reminder_prefs: {
      activities: { enabled: true, lead_days: 1 },
      deadlines: { enabled: true, lead_days: 7 },
      weekly_planning: { enabled: true },
      monthly_planning: { enabled: true },
      devotional: { enabled: true },
      checkins: { enabled: true, lead_days: 2 },
      reflection: { enabled: true },
    },
  };
}
