import { EFFORT_POINTS, EXAMPLE_THEMES } from "@/content/planner";
import type { Goal, GoalMonth, PriorityGroup, PriorityScores, WishlistItem } from "./types";

// ───────────── Prioritization ─────────────

export const SCORE_FACTORS: { key: keyof PriorityScores; label: string; hint: string }[] = [
  { key: "importance", label: "Personal importance", hint: "How much does this matter to you?" },
  { key: "urgency", label: "Urgency", hint: "Does this need to happen soon?" },
  { key: "impact", label: "Impact", hint: "How much will it change your life or others'?" },
  { key: "readiness", label: "Readiness", hint: "Are you ready to begin?" },
  { key: "resources", label: "Available resources", hint: "Do you have the time, money and support?" },
];

/** Average of the 1–5 ratings the user has given; null when nothing is rated yet. */
export function priorityScore(scores: PriorityScores): number | null {
  const vals = SCORE_FACTORS.map((f) => scores[f.key]).filter((v): v is number => typeof v === "number" && v > 0);
  if (!vals.length) return null;
  // Importance and impact carry a little more weight than the others.
  const weights: Record<string, number> = { importance: 1.5, impact: 1.25, urgency: 1, readiness: 0.75, resources: 0.75 };
  let sum = 0;
  let w = 0;
  for (const f of SCORE_FACTORS) {
    const v = scores[f.key];
    if (typeof v === "number" && v > 0) {
      sum += v * weights[f.key];
      w += weights[f.key];
    }
  }
  return Math.round((sum / w) * 10) / 10;
}

/** A recommendation only — the app never moves a goal without the user choosing to. */
export function recommendedGroup(scores: PriorityScores): Exclude<PriorityGroup, "unsorted"> | null {
  const s = priorityScore(scores);
  if (s == null) return null;
  if (s >= 4) return "must";
  if (s >= 3.2) return "important";
  if (s >= 2.4) return "nice";
  return "later";
}

/** Reorder a list after a drag: returns goals with new priority_group / priority_rank for changed rows only. */
export function rerank(goals: Goal[], group: PriorityGroup, orderedIds: string[]): { id: string; priority_group: PriorityGroup; priority_rank: number }[] {
  const byId = new Map(goals.map((g) => [g.id, g]));
  return orderedIds
    .map((id, i) => ({ id, priority_group: group, priority_rank: i }))
    .filter((u) => {
      const g = byId.get(u.id);
      return !g || g.priority_group !== u.priority_group || g.priority_rank !== u.priority_rank;
    });
}

// ───────────── Themes ─────────────

export function suggestThemes(items: Pick<WishlistItem, "title" | "notes">[], existing: string[] = []): { name: string; matches: string[] }[] {
  const have = new Set(existing.map((e) => e.toLowerCase()));
  const out: { name: string; matches: string[] }[] = [];
  for (const theme of EXAMPLE_THEMES) {
    if (have.has(theme.name.toLowerCase())) continue;
    const matches = items
      .filter((it) => {
        const text = `${it.title} ${it.notes ?? ""}`.toLowerCase();
        return theme.keywords.some((k) => text.includes(k));
      })
      .map((it) => it.title);
    if (matches.length) out.push({ name: theme.name, matches });
  }
  return out.sort((a, b) => b.matches.length - a.matches.length);
}

export function themeForText(text: string): string | null {
  const t = text.toLowerCase();
  const hit = EXAMPLE_THEMES.find((th) => th.keywords.some((k) => t.includes(k)));
  return hit?.name ?? null;
}

// ───────────── Wishlist → goal ─────────────

/** Fields carried from a wishlist item into a new goal, so nothing has to be re-entered. */
export function goalFieldsFromWishlist(item: WishlistItem): Partial<Goal> {
  const measurable = parseMeasurable(item.title);
  return {
    wishlist_item_id: item.id,
    title: item.title,
    description: item.notes,
    category_id: item.category_id,
    status: "not_started",
    ...(measurable ? { progress_type: "measurable", target_value: measurable.value, unit: measurable.unit, current_value: 0 } : {}),
  };
}

/** Detects simple measurable targets like "Save $10,000", "Read 12 books", "Run 5 km". */
export function parseMeasurable(text: string): { value: number; unit: string } | null {
  const money = text.match(/\$\s?([\d,]+(?:\.\d+)?)\s*(k)?/i);
  if (money) {
    const v = Number(money[1].replace(/,/g, "")) * (money[2] ? 1000 : 1);
    if (v > 0) return { value: v, unit: "$" };
  }
  const count = text.match(/\b(\d{1,5})\s+([a-z]+)/i);
  if (count) {
    const v = Number(count[1]);
    if (v > 0 && v < 100000) return { value: v, unit: count[2].toLowerCase() };
  }
  return null;
}

// ───────────── Month workload ─────────────

export interface MonthLoad {
  month: number;
  points: number;
  highCount: number;
  goalCount: number;
  level: "open" | "balanced" | "full" | "overloaded";
  warning: string | null;
}

export const CAPACITY_POINTS = 6;

export function monthWorkload(month: number, goals: Goal[], goalMonths: GoalMonth[]): MonthLoad {
  const ids = goalMonths.filter((gm) => gm.month === month).map((gm) => gm.goal_id);
  const gs = goals.filter((g) => ids.includes(g.id) && g.status !== "completed" && g.status !== "deferred");
  const points = gs.reduce((s, g) => s + EFFORT_POINTS[g.effort], 0);
  const highCount = gs.filter((g) => g.effort === "high").length;
  let level: MonthLoad["level"] = "open";
  if (points > 0) level = "balanced";
  if (points >= CAPACITY_POINTS - 1) level = "full";
  if (points > CAPACITY_POINTS || highCount >= 3) level = "overloaded";
  let warning: string | null = null;
  if (highCount >= 3) warning = `${highCount} high-effort goals share this month. Consider giving one of them a different season.`;
  else if (points > CAPACITY_POINTS) warning = "This month is carrying a lot. You might move a supporting goal to a lighter month.";
  return { month, points, highCount, goalCount: gs.length, level, warning };
}

/** Goals whose dependencies are scheduled later than the goal itself. */
export function dependencyConflicts(goals: Goal[], goalMonths: GoalMonth[]): { goalId: string; dependsOnId: string }[] {
  const firstMonth = (id: string) => {
    const ms = goalMonths.filter((gm) => gm.goal_id === id).map((gm) => gm.month);
    return ms.length ? Math.min(...ms) : null;
  };
  const out: { goalId: string; dependsOnId: string }[] = [];
  for (const g of goals) {
    const gm = firstMonth(g.id);
    if (gm == null) continue;
    for (const dep of g.depends_on ?? []) {
      const dm = firstMonth(dep);
      if (dm != null && dm > gm) out.push({ goalId: g.id, dependsOnId: dep });
    }
  }
  return out;
}

/** Move a goal from one month to another, keeping the same goal_months row (and id) so nothing is lost. */
export function planMove(goalMonths: GoalMonth[], goalId: string, fromMonth: number | null, toMonth: number | null):
  | { kind: "none" }
  | { kind: "insert"; month: number }
  | { kind: "update"; id: string; month: number }
  | { kind: "delete"; id: string } {
  if (fromMonth === toMonth) return { kind: "none" };
  const existingTarget = toMonth != null ? goalMonths.find((gm) => gm.goal_id === goalId && gm.month === toMonth) : undefined;
  const source = fromMonth != null ? goalMonths.find((gm) => gm.goal_id === goalId && gm.month === fromMonth) : undefined;
  if (toMonth == null) return source ? { kind: "delete", id: source.id } : { kind: "none" };
  if (existingTarget) return source ? { kind: "delete", id: source.id } : { kind: "none" };
  if (source) return { kind: "update", id: source.id, month: toMonth };
  return { kind: "insert", month: toMonth };
}
