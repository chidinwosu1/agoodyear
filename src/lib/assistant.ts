/**
 * "Build My Good Year" — the planning assistant.
 *
 * This is a deterministic, rules-based planner that runs entirely in the browser: no personal data leaves the
 * device. It implements the `PlanningProvider` interface so an AI provider (server-side, consent-gated) can be
 * swapped in later without changing the UI. Output is always a *preview*; nothing is saved until the user accepts.
 */
import { EFFORT_POINTS, MONTH_NAMES } from "@/content/planner";
import { CAPACITY_POINTS, recommendedGroup, themeForText } from "./planning";
import { addDays, weeksOfMonth } from "./dates";
import type { Goal, GoalMonth, ISODate, Milestone, PriorityGroup } from "./types";

export interface PlanningConstraints {
  hoursPerWeek: number;
  budget: number | null;
  commitments: string;
  importantDates: { date: ISODate; label: string }[];
  pace: "gentle" | "steady" | "ambitious";
  priorities: string;
  startMonth: number;
}

export interface SuggestedMilestone {
  key: string;
  title: string;
  month: number;
}

export interface SuggestedActivity {
  key: string;
  title: string;
  date: ISODate;
  milestoneKey: string;
}

export interface GoalSuggestion {
  key: string;
  goalId: string;
  goalTitle: string;
  months: number[];
  primaryMonth: number;
  milestones: SuggestedMilestone[];
  activities: SuggestedActivity[];
  priority: Exclude<PriorityGroup, "unsorted"> | null;
  theme: string | null;
  measurableHint: string | null;
  prerequisites: string[];
  warnings: string[];
}

export interface PlanPreview {
  suggestions: GoalSuggestion[];
  monthThemes: { month: number; theme: string }[];
  notes: string[];
  quarters: { label: string; title: string; months: { month: number; label: string }[] }[];
}

export interface PlanningProvider {
  id: string;
  label: string;
  generate(input: { year: number; goals: Goal[]; milestones: Milestone[]; goalMonths: GoalMonth[]; constraints: PlanningConstraints; variant: number }): Promise<PlanPreview>;
}

interface Template {
  match: RegExp;
  steps: string[]; // milestone titles, spread across the goal's months
  weekly: string[]; // first-milestone weekly activities
  prereq?: string[];
  measurable?: string;
  span: number; // months
  preferMonths?: number[];
}

const TEMPLATES: Template[] = [
  {
    match: /sav|emergency fund|debt|pay off|budget|\$/i,
    steps: ["Establish my savings plan", "Reach 25% of the target", "Reach 50% of the target", "Reach 75% of the target", "Reach the full target"],
    weekly: ["Review income and expenses", "Identify unnecessary spending", "Create a monthly savings budget", "Automate savings transfers"],
    measurable: "Track the dollar amount saved against your target.",
    span: 10,
    preferMonths: [2],
  },
  {
    match: /god|pray|bible|scripture|faith|spiritual|church|devotion/i,
    steps: ["Create a morning prayer routine", "Join a Bible study or small group", "Complete a Scripture reading plan", "Write a testimony of this year"],
    weekly: ["Choose a time and place for prayer", "Pick a Bible reading plan", "Pray with my accountability partner", "Journal what God is showing me"],
    measurable: "Count prayer mornings per week (e.g. 5 of 7).",
    span: 12,
    preferMonths: [1],
  },
  {
    match: /exercis|fitness|workout|run|5k|marathon|gym|weight|health|walk/i,
    steps: ["Establish a 3x/week routine", "Increase intensity or distance", "Complete a fitness challenge"],
    weekly: ["Choose a workout plan", "Schedule three workouts", "Prepare gear and meals", "Check in with a workout partner"],
    measurable: "Track workouts per week.",
    span: 6,
    preferMonths: [3],
  },
  {
    match: /promot|raise|career|job|salary|certif|lead/i,
    steps: ["Develop a promotion strategy", "Take on a visible project", "Gather feedback and wins", "Have the advancement conversation"],
    weekly: ["List my accomplishments", "Ask my manager what the next level requires", "Identify a stretch project", "Update my résumé"],
    span: 6,
    preferMonths: [4],
  },
  {
    match: /business|launch|startup|side hustle|shop|brand|entrepreneur/i,
    steps: ["Validate the business idea", "Build the first offer", "Launch to first customers", "Review and refine"],
    weekly: ["Write a one-page business idea", "Interview five potential customers", "Estimate startup costs", "Decide go / no-go"],
    prereq: ["A savings plan or startup budget", "Weekly time protected for building"],
    span: 5,
    preferMonths: [5],
  },
  {
    match: /travel|trip|vacation|visit|abroad|international/i,
    steps: ["Choose a destination and budget", "Book travel and lodging", "Take the trip"],
    weekly: ["Research destinations", "Set a travel budget", "Check passport and documents", "Compare flights"],
    prereq: ["Travel savings", "Time off approved"],
    span: 4,
    preferMonths: [6],
  },
  {
    match: /dat|marri|relationship|friend|family|reconnect|community|mentor/i,
    steps: ["Clarify what I'm looking for", "Create a regular rhythm of connection", "Invest in one deeper relationship"],
    weekly: ["Write what healthy connection looks like", "Reach out to one person", "Plan a gathering", "Reflect with a trusted friend"],
    span: 4,
    preferMonths: [8],
  },
  {
    match: /read|book|learn|course|language|study|class/i,
    steps: ["Choose resources and a schedule", "Reach the halfway point", "Finish and apply what I learned"],
    weekly: ["Pick the first book or course", "Block reading time", "Find a study partner", "Share one takeaway"],
    measurable: "Count books, lessons or hours completed.",
    span: 8,
  },
];

const GENERIC: Template = {
  match: /.*/,
  steps: ["Define what success looks like", "Take the first meaningful step", "Reach the halfway point", "Finish with intention"],
  weekly: ["Write down why this matters", "Break it into three next steps", "Schedule time on my calendar", "Share it with an accountability partner"],
  span: 3,
};

function templateFor(goal: Goal): Template {
  const text = `${goal.title} ${goal.description ?? ""}`;
  return TEMPLATES.find((t) => t.match.test(text)) ?? GENERIC;
}

const QUARTERS = [
  { label: "Q1", title: "Establish the Foundation" },
  { label: "Q2", title: "Position Yourself for Growth" },
  { label: "Q3", title: "Take Bold Action" },
  { label: "Q4", title: "Finish With Intention" },
];

const PRIORITY_ORDER: Record<string, number> = { must: 0, important: 1, nice: 2, unsorted: 3, later: 4 };

export const rulesProvider: PlanningProvider = {
  id: "rules",
  label: "Built-in planner (private, on-device)",
  async generate({ year, goals, milestones, goalMonths, constraints, variant }) {
    const notes: string[] = [];
    const paceFactor = { gentle: 0.7, steady: 1, ambitious: 1.3 }[constraints.pace];
    const capacity = Math.max(2, Math.round(CAPACITY_POINTS * paceFactor * Math.min(1.5, Math.max(0.5, constraints.hoursPerWeek / 8))));
    const start = Math.min(12, Math.max(1, constraints.startMonth));
    const months = Array.from({ length: 13 - start }, (_, i) => start + i);

    // Busy months from important dates / commitments reduce capacity there.
    const busy = new Map<number, number>();
    for (const d of constraints.importantDates) {
      if (!d.date.startsWith(String(year))) continue;
      const m = Number(d.date.slice(5, 7));
      busy.set(m, (busy.get(m) ?? 0) + 1);
    }

    const load = new Map<number, number>(months.map((m) => [m, 0]));
    for (const gm of goalMonths) {
      const g = goals.find((x) => x.id === gm.goal_id);
      if (g && load.has(gm.month)) load.set(gm.month, (load.get(gm.month) ?? 0) + EFFORT_POINTS[g.effort]);
    }
    const primaryTaken = new Set(goalMonths.filter((gm) => gm.role === "primary").map((gm) => gm.month));

    const candidates = goals
      .filter((g) => g.status !== "completed" && g.status !== "deferred" && g.priority_group !== "later")
      .sort((a, b) => PRIORITY_ORDER[a.priority_group] - PRIORITY_ORDER[b.priority_group] || a.priority_rank - b.priority_rank);

    if (!candidates.length) notes.push("Add a few goals (or convert wishlist items) and the planner will map them across your year.");
    const userPriorities = constraints.priorities.toLowerCase();
    let budgetLeft = constraints.budget ?? Infinity;
    const suggestions: GoalSuggestion[] = [];

    candidates.forEach((goal, idx) => {
      const t = templateFor(goal);
      const warnings: string[] = [];
      const already = goalMonths.filter((gm) => gm.goal_id === goal.id).map((gm) => gm.month);
      const capFor = (m: number) => capacity - (busy.get(m) ?? 0) * 2;

      // Pick a primary month: preferred month (if open), otherwise the lightest month; variants rotate the choice.
      let primary: number;
      if (already.length) primary = Math.min(...already);
      else {
        const prefs = (t.preferMonths ?? []).filter((m) => months.includes(m) && !primaryTaken.has(m));
        const ranked = [...months].sort((a, b) => (load.get(a)! - capFor(a)) - (load.get(b)! - capFor(b)) || a - b);
        const openRanked = ranked.filter((m) => !primaryTaken.has(m));
        const pool = prefs.length && variant % 2 === 0 ? prefs : openRanked.length ? openRanked : ranked;
        primary = pool[(variant + (prefs.length ? 0 : idx)) % Math.min(pool.length, 3)] ?? pool[0] ?? start;
      }
      primaryTaken.add(primary);

      // Spread milestones over the goal's span, starting at the primary month.
      const effortSpan = goal.effort === "high" ? 1 : 0;
      const span = Math.max(1, Math.min(t.span + effortSpan, 13 - primary));
      const msCount = Math.min(t.steps.length, Math.max(1, Math.ceil(span / 3)) + (goal.effort === "high" ? 1 : 0));
      const existingMs = milestones.filter((m) => m.goal_id === goal.id);
      const steps = existingMs.length ? [] : t.steps.slice(0, msCount);
      if (steps.length && steps.length < t.steps.length) steps[steps.length - 1] = t.steps[t.steps.length - 1];
      const msMonths = steps.map((_, i) => Math.min(12, primary + Math.round((i * (span - 1)) / Math.max(1, steps.length - 1))));
      const suggestedMs: SuggestedMilestone[] = steps.map((title, i) => ({ key: `${goal.id}:m${i}`, title, month: msMonths[i] }));
      const goalMonthsList = [...new Set([primary, ...msMonths])].sort((a, b) => a - b);

      for (const m of goalMonthsList) load.set(m, (load.get(m) ?? 0) + EFFORT_POINTS[goal.effort] * (m === primary ? 1 : 0.5));

      // Weekly activities for the first milestone month
      const firstMonth = suggestedMs[0]?.month ?? primary;
      const weeks = weeksOfMonth(year, firstMonth);
      const activities: SuggestedActivity[] = suggestedMs.length
        ? t.weekly.map((title, i) => ({ key: `${goal.id}:a${i}`, title, date: addDays(weeks[Math.min(i, weeks.length - 1)].start, 1), milestoneKey: suggestedMs[0].key }))
        : [];

      // Realism checks
      if (load.get(primary)! > capFor(primary)) warnings.push(`${MONTH_NAMES[primary - 1]} is already full. Consider a gentler start or moving a supporting goal.`);
      if (goal.cost && goal.cost > budgetLeft) warnings.push(`Estimated cost ($${goal.cost.toLocaleString()}) is more than the remaining budget you entered.`);
      if (goal.cost) budgetLeft -= goal.cost;
      if (goal.target_date) {
        const targetMonth = Number(goal.target_date.slice(5, 7));
        if (goal.target_date.startsWith(String(year)) && targetMonth < primary) warnings.push(`The target date (${MONTH_NAMES[targetMonth - 1]}) comes before the suggested start. You may want a later target.`);
        if (goal.effort === "high" && targetMonth - primary < 2 && targetMonth >= primary) warnings.push("This is a high-effort goal with less than two months to complete — that may be ambitious.");
      }
      if (goal.effort === "high" && constraints.hoursPerWeek < 4) warnings.push("High-effort goals usually need more than 4 hours a week.");
      for (const dep of goal.depends_on ?? []) {
        const d = suggestions.find((s) => s.goalId === dep);
        if (d && d.primaryMonth > primary) warnings.push(`Depends on "${d.goalTitle}", which is planned later.`);
      }

      const matchesPriorities = userPriorities && goal.title.toLowerCase().split(/\s+/).some((w) => w.length > 3 && userPriorities.includes(w));
      let priority = goal.priority_group === "unsorted" ? recommendedGroup(goal.scores ?? {}) : null;
      if (goal.priority_group === "unsorted" && !priority) priority = matchesPriorities ? "must" : "important";

      suggestions.push({
        key: goal.id,
        goalId: goal.id,
        goalTitle: goal.title,
        months: goalMonthsList,
        primaryMonth: primary,
        milestones: suggestedMs,
        activities,
        priority,
        theme: themeForText(`${goal.title} ${goal.description ?? ""}`),
        measurableHint: goal.progress_type !== "measurable" && t.measurable ? t.measurable : null,
        prerequisites: t.prereq ?? [],
        warnings,
      });
    });

    // Distribution check
    const counts = months.map((m) => suggestions.filter((s) => s.primaryMonth === m).length);
    if (counts.some((c) => c > 1)) notes.push("Some months hold more than one primary goal. One clear focus per month tends to work best.");
    const empty = months.filter((m) => !suggestions.some((s) => s.months.includes(m)) && !goalMonths.some((gm) => gm.month === m));
    if (empty.length && suggestions.length) notes.push(`Open months (${empty.map((m) => MONTH_NAMES[m - 1]).join(", ")}) are good for rest, catch-up, or reflection.`);
    if (constraints.commitments.trim()) notes.push("Your existing commitments were considered: months with important dates were given lighter loads.");

    const monthThemes = months.map((m) => {
      const s = suggestions.find((x) => x.primaryMonth === m);
      return { month: m, theme: s?.theme ?? (m === 12 ? "Reflection" : m === 11 ? "Gratitude" : "") };
    }).filter((x) => x.theme);

    const quarters = QUARTERS.map((q, qi) => ({
      ...q,
      months: [1, 2, 3].map((k) => qi * 3 + k).map((m) => {
        const s = suggestions.find((x) => x.primaryMonth === m);
        const existingPrimary = goalMonths.find((gm) => gm.month === m && gm.role === "primary");
        const title = s?.milestones[0]?.title ?? s?.goalTitle ?? goals.find((g) => g.id === existingPrimary?.goal_id)?.title ?? (m === 12 ? "Reflect and celebrate" : "Rest & catch up");
        return { month: m, label: title };
      }),
    }));

    return { suggestions, monthThemes, notes, quarters };
  },
};

/** Suggested activities for one week of a goal (used by the weekly planner; always shown as a preview first). */
export function suggestWeekActivities(goal: Goal, weekIndex: number, existingTitles: string[]): string[] {
  const t = templateFor(goal);
  const have = new Set(existingTitles.map((x) => x.toLowerCase()));
  const rotated = [...t.weekly.slice(weekIndex % t.weekly.length), ...t.weekly.slice(0, weekIndex % t.weekly.length)];
  const picks = rotated.filter((x) => !have.has(x.toLowerCase())).slice(0, 3);
  return picks.length ? picks : [`Take one step toward "${goal.title}"`, "Review progress and adjust", "Share an update with my accountability partner"];
}
