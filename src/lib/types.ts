// Row types mirror supabase/migrations exactly (snake_case) so the same objects flow through both storage backends.

export type ISODate = string; // YYYY-MM-DD (a calendar date in the user's own time zone)

interface Base {
  id: string;
  plan_id: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  first_name: string | null;
  timezone: string;
  color_mode: "system" | "light" | "dark";
  reminder_prefs: ReminderPrefs;
  ai_consent: boolean;
  active_plan_id: string | null;
  /** Guided journey (content + terminology only). Any registered journey id; defaults to "faith". */
  journey: string;
  /** Start of the free trial (no card needed). */
  trial_started_at?: string;
}

export type ReminderKind =
  | "activities"
  | "deadlines"
  | "weekly_planning"
  | "monthly_planning"
  | "devotional"
  | "checkins"
  | "reflection";

export type ReminderPrefs = Partial<Record<ReminderKind, { enabled: boolean; lead_days?: number }>>;

export interface AnnualPlan {
  id: string;
  year: number;
  vision: string | null;
  word_of_year: string | null;
  scripture_ref: string | null;
  scripture_text: string | null;
  good_year_answer: string | null;
  focus_areas: string[];
  core_values: string[];
  onboarding_step: number;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
}

export interface LifeCategory extends Base {
  parent_id: string | null;
  name: string;
  description: string | null;
  is_custom: boolean;
  sort_order: number;
}

export interface WishlistItem extends Base {
  category_id: string | null;
  title: string;
  notes: string | null;
  image_url: string | null;
  sort_order: number;
  converted_goal_id: string | null;
}

export interface Theme extends Base {
  name: string;
  description: string | null;
  color: string | null;
  sort_order: number;
}

export type Effort = "low" | "medium" | "high";
export type PriorityGroup = "unsorted" | "must" | "important" | "nice" | "later";
export type GoalStatus = "idea" | "not_started" | "in_progress" | "on_hold" | "completed" | "deferred";
export type ProgressType = "measurable" | "milestone" | "qualitative";

export interface PriorityScores {
  importance?: number;
  urgency?: number;
  impact?: number;
  readiness?: number;
  resources?: number;
}

export interface Goal extends Base {
  wishlist_item_id: string | null;
  category_id: string | null;
  partner_id: string | null;
  title: string;
  description: string | null;
  why: string | null;
  desired_outcome: string | null;
  success_criteria: string | null;
  target_date: ISODate | null;
  effort: Effort;
  cost: number | null;
  resources: string | null;
  dependencies: string | null;
  depends_on: string[];
  priority_group: PriorityGroup;
  priority_rank: number;
  status: GoalStatus;
  progress_type: ProgressType;
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  manual_progress: number;
  scripture_ref: string | null;
  scripture_text: string | null;
  prayer: string | null;
  focus_answers: Record<string, string>;
  scores: PriorityScores;
  deferred_to_year: number | null;
  completed_at: string | null;
}

export interface GoalTheme extends Base {
  goal_id: string;
  theme_id: string;
}

export interface MonthlyPlan extends Base {
  month: number;
  theme_id: string | null;
  theme_text: string | null;
  why: string | null;
  scripture_ref: string | null;
  scripture_text: string | null;
  prayer: string | null;
  checkin_partner_id: string | null;
  checkin_date: ISODate | null;
}

export interface GoalMonth extends Base {
  goal_id: string;
  month: number;
  role: "primary" | "supporting";
  sort_order: number;
}

export interface Milestone extends Base {
  goal_id: string;
  title: string;
  month: number | null;
  due_date: ISODate | null;
  completed: boolean;
  completed_at: string | null;
  sort_order: number;
}

export interface WeeklyPlan extends Base {
  week_start: ISODate;
  month: number;
  focus: string | null;
  outcome: string | null;
  goal_id: string | null;
  accountability_note: string | null;
  checkin_date: ISODate | null;
}

export type ActivityStatus = "todo" | "done" | "deferred" | "canceled";

export interface Activity extends Base {
  goal_id: string | null;
  milestone_id: string | null;
  parent_activity_id: string | null;
  title: string;
  description: string | null;
  scheduled_date: ISODate | null;
  due_date: ISODate | null;
  duration_minutes: number | null;
  priority: Effort;
  status: ActivityStatus;
  notes: string | null;
  is_priority: boolean;
  completed_at: string | null;
  sort_order: number;
}

export interface RecurringActivity extends Base {
  goal_id: string | null;
  milestone_id: string | null;
  title: string;
  description: string | null;
  frequency: "daily" | "weekly" | "monthly";
  weekdays: number[];
  start_date: ISODate;
  end_date: ISODate | null;
  duration_minutes: number | null;
  is_habit: boolean;
  completions: ISODate[];
  skipped: ISODate[];
}

export interface AccountabilityPartner extends Base {
  name: string;
  contact: string | null;
  support: string | null;
  frequency: "weekly" | "biweekly" | "monthly" | "quarterly" | "as_needed";
  notes: string | null;
}

export interface Checkin extends Base {
  partner_id: string;
  goal_id: string | null;
  date: ISODate;
  notes: string | null;
  completed: boolean;
}

export interface Prayer extends Base {
  goal_id: string | null;
  title: string | null;
  body: string;
  answered: boolean;
  answered_note: string | null;
  answered_at: string | null;
}

export type ReflectionKind =
  | "weekly"
  | "monthly"
  | "quarterly"
  | "annual"
  | "gratitude"
  | "scripture"
  | "affirmation"
  | "journal";

export interface Reflection extends Base {
  kind: ReflectionKind;
  period_key: string | null;
  goal_id: string | null;
  scripture_ref: string | null;
  title: string | null;
  body: string | null;
  answers: Record<string, string>;
}

export interface NotificationState extends Base {
  key: string;
  kind: string;
  dismissed_at: string | null;
  snoozed_until: ISODate | null;
}

/** Plan-scoped tables (everything that hangs off annual_plans.id). */
export interface PlanTables {
  life_categories: LifeCategory;
  wishlist_items: WishlistItem;
  themes: Theme;
  goals: Goal;
  goal_themes: GoalTheme;
  monthly_plans: MonthlyPlan;
  goal_months: GoalMonth;
  milestones: Milestone;
  weekly_plans: WeeklyPlan;
  activities: Activity;
  recurring_activities: RecurringActivity;
  accountability_partners: AccountabilityPartner;
  checkins: Checkin;
  prayers: Prayer;
  reflections: Reflection;
  notifications: NotificationState;
}

export type TableName = keyof PlanTables;

export const PLAN_TABLES: TableName[] = [
  "life_categories",
  "themes",
  "accountability_partners",
  "goals",
  "wishlist_items",
  "goal_themes",
  "monthly_plans",
  "goal_months",
  "milestones",
  "weekly_plans",
  "activities",
  "recurring_activities",
  "checkins",
  "prayers",
  "reflections",
  "notifications",
];

export type PlanData = { [K in TableName]: PlanTables[K][] };

export function emptyPlanData(): PlanData {
  return Object.fromEntries(PLAN_TABLES.map((t) => [t, []])) as unknown as PlanData;
}
