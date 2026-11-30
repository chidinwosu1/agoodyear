import { MONTH_NAMES } from "@/content/planner";
import { addDays, formatDate, weekForDate } from "./dates";
import type { ISODate, PlanData, ReminderKind, ReminderPrefs } from "./types";

export interface Reminder {
  key: string;
  kind: ReminderKind;
  title: string;
  detail?: string;
  href: string;
  date: ISODate;
}

const on = (prefs: ReminderPrefs, k: ReminderKind) => prefs[k]?.enabled !== false;
const lead = (prefs: ReminderPrefs, k: ReminderKind, d: number) => prefs[k]?.lead_days ?? d;

/** Gentle, encouraging in-app reminders. Language is never guilt-based: overdue items are "ready when you are". */
export function computeReminders(data: PlanData, prefs: ReminderPrefs, today: ISODate, year: number, copy: { reminderTitle: string; reminderDetail: string } = { reminderTitle: "Begin with God", reminderDetail: "Take a quiet moment with today's Scripture." }): Reminder[] {
  const out: Reminder[] = [];
  const dismissed = new Set(data.notifications.filter((n) => n.dismissed_at || (n.snoozed_until && n.snoozed_until > today)).map((n) => n.key));

  if (on(prefs, "activities")) {
    const until = addDays(today, lead(prefs, "activities", 1));
    for (const a of data.activities) {
      if (a.status !== "todo" || !a.scheduled_date || a.parent_activity_id) continue;
      if (a.scheduled_date >= today && a.scheduled_date <= until)
        out.push({ key: `activity:${a.id}:${a.scheduled_date}`, kind: "activities", title: a.title, detail: a.scheduled_date === today ? "Planned for today" : `Coming up ${formatDate(a.scheduled_date, { weekday: "long" })}`, href: "/calendar", date: a.scheduled_date });
    }
    const waiting = data.activities.filter((a) => a.status === "todo" && a.scheduled_date && a.scheduled_date < today && !a.parent_activity_id).length;
    if (waiting) out.push({ key: `waiting:${today}`, kind: "activities", title: `${waiting} ${waiting === 1 ? "activity is" : "activities are"} ready when you are`, detail: "Pick them back up, reschedule, or let them go — all are okay.", href: "/calendar?view=list&filter=overdue", date: today });
  }

  if (on(prefs, "deadlines")) {
    const until = addDays(today, lead(prefs, "deadlines", 7));
    for (const g of data.goals) if (g.target_date && g.status !== "completed" && g.status !== "deferred" && g.target_date >= today && g.target_date <= until)
      out.push({ key: `goal:${g.id}:${g.target_date}`, kind: "deadlines", title: `${g.title}`, detail: `Target date ${formatDate(g.target_date)} — you're closer than you think.`, href: `/goals/${g.id}`, date: g.target_date });
    for (const m of data.milestones) if (m.due_date && !m.completed && m.due_date >= today && m.due_date <= until)
      out.push({ key: `milestone:${m.id}:${m.due_date}`, kind: "deadlines", title: `Milestone: ${m.title}`, detail: `Due ${formatDate(m.due_date)}`, href: `/goals/${m.goal_id}`, date: m.due_date });
  }

  if (on(prefs, "checkins")) {
    const until = addDays(today, lead(prefs, "checkins", 2));
    for (const c of data.checkins) if (!c.completed && c.date >= today && c.date <= until) {
      const p = data.accountability_partners.find((x) => x.id === c.partner_id);
      out.push({ key: `checkin:${c.id}`, kind: "checkins", title: `Check-in with ${p?.name ?? "your partner"}`, detail: formatDate(c.date, { weekday: "long", month: "short", day: "numeric" }), href: "/faith?tab=circle", date: c.date });
    }
  }

  const inYear = today.startsWith(String(year));
  const week = weekForDate(today);
  if (on(prefs, "weekly_planning") && inYear) {
    const planned = data.weekly_plans.some((w) => w.week_start === week.start && (w.focus || w.outcome));
    if (!planned) out.push({ key: `weekplan:${week.start}`, kind: "weekly_planning", title: "Plan your week", detail: "A few minutes of intention sets the tone.", href: `/plan/${week.month}?week=${week.start}`, date: today });
  }
  if (on(prefs, "monthly_planning")) {
    const m = Number(today.slice(5, 7));
    // In the last week of a month, look ahead to next month's focus.
    const target = m < 12 && Number(addDays(today, 7).slice(5, 7)) !== m ? m + 1 : m;
    const mp = data.monthly_plans.find((x) => x.month === target);
    const hasPrimary = data.goal_months.some((gm) => gm.month === target && gm.role === "primary");
    if (inYear && (!mp?.theme_text || !hasPrimary)) out.push({ key: `monthplan:${year}-${target}`, kind: "monthly_planning", title: `Set your focus for ${MONTH_NAMES[target - 1]}`, detail: "One theme. One clear goal.", href: `/plan/${target}`, date: today });
  }
  if (on(prefs, "devotional")) out.push({ key: `devotional:${today}`, kind: "devotional", title: copy.reminderTitle, detail: copy.reminderDetail, href: "/faith", date: today });
  if (on(prefs, "reflection")) {
    const dow = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8))).getDay();
    if (inYear && (dow === 0 || dow === 6) && !data.reflections.some((r) => r.kind === "weekly" && r.period_key === week.start))
      out.push({ key: `reflect:${week.start}`, kind: "reflection", title: "Weekly reflection", detail: "What worked? What needs to shift?", href: `/reflections?kind=weekly&period=${week.start}`, date: today });
  }

  return out.filter((r) => !dismissed.has(r.key)).sort((a, b) => a.date.localeCompare(b.date));
}

export const REMINDER_LABELS: Record<ReminderKind, { label: string; hasLead: boolean }> = {
  activities: { label: "Upcoming activities", hasLead: true },
  deadlines: { label: "Goal & milestone deadlines", hasLead: true },
  weekly_planning: { label: "Weekly planning", hasLead: false },
  monthly_planning: { label: "Monthly planning", hasLead: false },
  devotional: { label: "Daily devotional or reflection", hasLead: false },
  checkins: { label: "Accountability check-ins", hasLead: true },
  reflection: { label: "Reflection sessions", hasLead: false },
};
