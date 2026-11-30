"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarPlus, NotebookPen, Plus, Sparkles, Target, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { useFocusMonth, useGoalsById, useJourney, useToday } from "@/lib/hooks";
import { activityStats, goalProgress, monthProgress, yearSummary } from "@/lib/progress";
import { addDays, diffDays, formatDate, weekForDate } from "@/lib/dates";
import { occurrences } from "@/lib/recurrence";
import { MONTH_NAMES, MONTH_SHORT, PRINCIPLES, REFLECTION_PROMPTS } from "@/content/planner";
import { weeklyInspiration } from "@/content/journeys";
import { InspirationQuote } from "@/components/inspiration";
import { ActivityRow, HabitRow, useActivityEditor } from "@/components/activities";
import { QuickWishModal } from "@/components/quick-wish";
import { Badge, Button, Card, cx, EmptyState, LinkButton, ProgressBar, ProgressRing, SectionTitle } from "@/components/ui";

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  const plan = useStore((s) => s.plan)!;
  const profile = useStore((s) => s.profile);
  const data = useStore((s) => s.data);
  const today = useToday();
  const focusMonth = useFocusMonth();
  const goalsById = useGoalsById();
  const editor = useActivityEditor();
  const journey = useJourney();
  const [wishOpen, setWishOpen] = useState(false);

  const summary = useMemo(() => yearSummary(data), [data]);
  const monthPlan = data.monthly_plans.find((m) => m.month === focusMonth);
  const primary = data.goal_months.find((gm) => gm.month === focusMonth && gm.role === "primary");
  const primaryGoal = primary ? goalsById.get(primary.goal_id) : undefined;
  const theme = monthPlan?.theme_id ? data.themes.find((t) => t.id === monthPlan.theme_id) : null;

  const inYear = today.startsWith(String(plan.year));
  const agendaDay = inYear ? today : null;
  const week = weekForDate(inYear ? today : `${plan.year}-01-07`);

  const todays = useMemo(() => (agendaDay ? data.activities.filter((a) => a.scheduled_date === agendaDay && !a.parent_activity_id && a.status !== "canceled") : []), [data.activities, agendaDay]);
  const habitsToday = useMemo(() => (agendaDay ? data.recurring_activities.filter((r) => occurrences(r, agendaDay, agendaDay).length) : []), [data.recurring_activities, agendaDay]);
  const weekPriorities = useMemo(
    () => data.activities.filter((a) => !a.parent_activity_id && a.scheduled_date && a.scheduled_date >= week.start && a.scheduled_date <= week.end && (a.is_priority || a.priority === "high") && a.status !== "canceled"),
    [data.activities, week.start, week.end],
  );
  const weekStats = activityStats(data.activities.filter((a) => !a.parent_activity_id), data.recurring_activities, { from: week.start, to: week.end });
  const monthStart = `${plan.year}-${String(focusMonth).padStart(2, "0")}-01`;
  const monthStats = activityStats(data.activities.filter((a) => !a.parent_activity_id), [], { from: monthStart, to: addDays(monthStart, 30) });

  const upcomingMilestones = useMemo(
    () => data.milestones.filter((m) => !m.completed && (m.due_date ? m.due_date >= today : (m.month ?? 0) >= focusMonth)).sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9")).slice(0, 4),
    [data.milestones, today, focusMonth],
  );

  const recent = useMemo(() => {
    const since = addDays(today, -21);
    const items: { key: string; label: string; when: string; href: string }[] = [];
    for (const g of data.goals) if (g.status === "completed" && g.completed_at && g.completed_at.slice(0, 10) >= since) items.push({ key: g.id, label: `Completed goal: ${g.title}`, when: g.completed_at.slice(0, 10), href: `/goals/${g.id}` });
    for (const m of data.milestones) if (m.completed && m.completed_at && m.completed_at.slice(0, 10) >= since) items.push({ key: m.id, label: `Milestone reached: ${m.title}`, when: m.completed_at.slice(0, 10), href: `/goals/${m.goal_id}` });
    for (const a of data.activities) if (a.status === "done" && !a.parent_activity_id && a.completed_at && a.completed_at.slice(0, 10) >= since) items.push({ key: a.id, label: a.title, when: a.completed_at.slice(0, 10), href: "/calendar" });
    for (const p of data.prayers) if (p.answered && p.answered_at && p.answered_at.slice(0, 10) >= since) items.push({ key: p.id, label: `Answered prayer: ${p.title ?? "Prayer"}`, when: p.answered_at.slice(0, 10), href: "/faith?tab=prayer" });
    return items.sort((a, b) => b.when.localeCompare(a.when)).slice(0, 5);
  }, [data, today]);

  const dayIndex = Math.max(0, diffDays(today, `${plan.year}-01-01`));
  const weekScripture = weeklyInspiration(journey, Math.floor(dayIndex / 7));
  const basePrompt = REFLECTION_PROMPTS[Math.floor(dayIndex / 7) % REFLECTION_PROMPTS.length];
  const prompt = { ...basePrompt, label: journey.promptLabels[basePrompt.key] ?? basePrompt.label };
  const daysUntil = diffDays(`${plan.year}-01-01`, today);

  return (
    <div className="space-y-6">
      {!plan.onboarding_complete && (
        <Card className="flex flex-col gap-3 border-gold/50 bg-gold-soft/40 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Your vision setup is saved.</p>
            <p className="text-sm text-muted">Pick up where you left off whenever you're ready.</p>
          </div>
          <LinkButton href="/onboarding" variant="primary" size="sm">Continue setup <ArrowRight size={14} /></LinkButton>
        </Card>
      )}

      {/* Hero */}
      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="paint-hero relative px-6 py-8 text-white sm:px-10 sm:py-10">
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/45 to-black/10" />
          <div className="relative">
            <p className="text-[0.72rem] font-bold tracking-[0.14em] text-white/85">THE GOOD YEAR / {plan.year}</p>
            <h1 className="display mt-2 text-[2.2rem] leading-tight sm:text-5xl">
              {greeting()}{profile?.first_name ? `, ${profile.first_name}` : ""}.
            </h1>
            <p className="mt-1 text-lg font-semibold text-white/90 sm:text-xl">Your year of purpose. Dream · Plan · Pray · Achieve</p>
            {daysUntil > 0 && <p className="mt-3 inline-block rounded-md bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur">Your year begins in {daysUntil} {daysUntil === 1 ? "day" : "days"}</p>}
          </div>
        </div>
        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="eyebrow mb-2">My vision for this year</p>
            {plan.vision ? (
              <p className="max-w-xl text-lg leading-relaxed">{plan.vision}</p>
            ) : (
              <p className="text-muted">Write the vision, and make it plain. <Link className="text-gold-ink underline" href="/onboarding">Write your vision</Link></p>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {plan.word_of_year && (
                <div className="rounded-lg border-l-4 border-paint-magenta bg-blush-soft px-4 py-2">
                  <p className="eyebrow !text-[0.6rem]">Word of the year</p>
                  <p className="display text-2xl text-rose-ink">{plan.word_of_year}</p>
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <Stat value={summary.total} label="Annual goals" />
              <Stat value={summary.inProgress} label="In progress" />
              <Stat value={`${summary.completionPercent}%`} label="Completed" />
            </div>
            <div className="flex items-center gap-4 rounded-2xl bg-surface-2/70 p-4">
              <ProgressRing value={summary.averageProgress} label="Average progress toward goals" size={72} />
              <div>
                <p className="font-semibold">Annual progress</p>
                <p className="text-sm text-muted">Average progress across your active goals. Every step counts.</p>
              </div>
            </div>
            {plan.scripture_text && <InspirationQuote label={journey.terms.inspirationOfYear} item={{ text: plan.scripture_text, source: plan.scripture_ref }} />}
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
        <Button onClick={() => setWishOpen(true)}><Sparkles size={16} /> Add to wishlist</Button>
        <LinkButton href="/goals?new=1"><Target size={16} /> Create a goal</LinkButton>
        <Button onClick={() => editor.open({ scheduled_date: agendaDay ?? `${plan.year}-01-04` })}><CalendarPlus size={16} /> Schedule an activity</Button>
        <LinkButton href="/reflections?new=1"><NotebookPen size={16} /> Record a reflection</LinkButton>
      </nav>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Monthly focus */}
        <Card className="lg:col-span-2">
          <p className="eyebrow text-gold-ink">{MONTH_NAMES[focusMonth - 1]} · Your monthly focus</p>
          <h2 className="display mt-1 text-4xl">{monthPlan?.theme_text || theme?.name || "Choose a theme"}</h2>
          {primaryGoal ? (
            <p className="mt-2 text-lg">Primary goal: <Link href={`/goals/${primaryGoal.id}`} className="font-medium text-gold-ink hover:underline">{primaryGoal.title}</Link></p>
          ) : (
            <p className="mt-2 text-muted">One theme. One clear goal. A practical plan for progress.</p>
          )}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <ProgressBar value={monthStats.percent} label="Monthly activities completed" />
              <p className="mt-1.5 text-sm text-muted">{monthStats.percent}% of this month's activities completed</p>
            </div>
            <div>
              <ProgressBar value={monthProgress(focusMonth, data)} label="Monthly milestone progress" tone="sage" />
              <p className="mt-1.5 text-sm text-muted">{monthProgress(focusMonth, data)}% of this month's milestones reached</p>
            </div>
          </div>
          <div className="mt-5"><LinkButton href={`/plan/${focusMonth}`} size="sm" variant="soft">Open {MONTH_NAMES[focusMonth - 1]} <ArrowRight size={14} /></LinkButton></div>
        </Card>

        {/* Reflection prompt */}
        <Card className="bg-blush-soft/50">
          <p className="eyebrow">{journey.terms.inspirationOfWeek}</p>
          <blockquote className="mt-2 text-xl leading-snug">“{weekScripture.text}”</blockquote>
          {weekScripture.source && <p className="mt-1 text-xs font-bold text-tan-ink">{weekScripture.source}{journey.terms.showReference ? " · KJV" : ""}</p>}
          <div className="mt-5 border-t border-line pt-4">
            <p className="eyebrow">Reflect</p>
            <p className="mt-1 font-medium">{prompt.label}</p>
            <LinkButton href="/reflections?new=1" size="sm" className="mt-3">Write a reflection</LinkButton>
          </div>
        </Card>
      </div>

      {/* Roadmap strip */}
      <Card>
        <SectionTitle action={<Link href="/plan" className="text-sm text-gold-ink hover:underline">Annual plan</Link>}>Your annual roadmap</SectionTitle>
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {MONTH_SHORT.map((m, i) => {
            const mp = data.monthly_plans.find((x) => x.month === i + 1);
            const label = mp?.theme_text || data.themes.find((t) => t.id === mp?.theme_id)?.name || "—";
            return (
              <li key={m}>
                <Link href={`/plan/${i + 1}`} aria-current={i + 1 === focusMonth ? "date" : undefined}
                  className={cx("flex h-full flex-col rounded-2xl border px-2.5 py-2 text-left transition hover:border-gold", i + 1 === focusMonth ? "border-gold bg-gold-soft/60" : "border-line")}>
                  <span className="text-[0.7rem] font-semibold tracking-wider text-muted">{m}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm leading-tight">{label}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => editor.open({ scheduled_date: agendaDay ?? undefined })}><Plus size={14} /> Add</Button>}>
            Today · {formatDate(today, { weekday: "long", month: "long", day: "numeric" })}
          </SectionTitle>
          {!agendaDay ? (
            <p className="text-sm text-muted">Your {plan.year} plan hasn't started yet. Use this time to dream, prioritize and map your year.</p>
          ) : todays.length + habitsToday.length === 0 ? (
            <EmptyState title="A quiet day">Nothing is scheduled today. Rest is part of the plan, too.</EmptyState>
          ) : (
            <ul className="space-y-0.5">
              {habitsToday.map((r) => <HabitRow key={r.id} r={r} date={agendaDay} />)}
              {todays.map((a) => <ActivityRow key={a.id} a={a} showDate={false} onEdit={editor.edit} />)}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle action={<Link className="text-sm text-gold-ink hover:underline" href={`/plan/${week.month}?week=${week.start}`}>Plan week</Link>}>This week's priorities</SectionTitle>
          {weekPriorities.length === 0 ? (
            <EmptyState title="Choose a few priorities">Mark activities as a weekly priority to see them here.</EmptyState>
          ) : (
            <ul className="space-y-0.5">{weekPriorities.map((a) => <ActivityRow key={a.id} a={a} onEdit={editor.edit} />)}</ul>
          )}
          <div className="mt-4">
            <ProgressBar value={weekStats.percent} label="Weekly activity completion" tone="sage" />
            <p className="mt-1.5 text-sm text-muted">{weekStats.done} of {weekStats.total} activities completed this week</p>
          </div>
        </Card>

        <Card>
          <SectionTitle>Upcoming milestones</SectionTitle>
          {upcomingMilestones.length === 0 ? (
            <p className="text-sm text-muted">Break a goal into milestones to see what's next.</p>
          ) : (
            <ul className="divide-y divide-line">
              {upcomingMilestones.map((m) => {
                const g = goalsById.get(m.goal_id);
                return (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.title}</p>
                      {g && <Link href={`/goals/${g.id}`} className="text-xs text-gold-ink hover:underline">{g.title} · {goalProgress(g, data.milestones)}%</Link>}
                    </div>
                    <Badge tone="gold">{m.due_date ? formatDate(m.due_date) : m.month ? MONTH_NAMES[m.month - 1] : "Unscheduled"}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle>Recent accomplishments</SectionTitle>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">Your wins will gather here. Even small steps are worth celebrating.</p>
          ) : (
            <ul className="space-y-2">
              {recent.map((r) => (
                <li key={r.key} className="flex items-start gap-2">
                  <Trophy size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                  <Link href={r.href} className="flex-1 hover:underline">{r.label}</Link>
                  <span className="text-xs text-muted">{formatDate(r.when)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

            {editor.element}
      <QuickWishModal open={wishOpen} onClose={() => setWishOpen(false)} />
    </div>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-2xl bg-surface-2/70 px-2 py-3">
      <p className="display text-4xl">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
