"use client";

import { InspirationQuote, PageInspiration } from "@/components/inspiration";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { moveGoalToMonth, setGoalStatus } from "@/lib/actions";
import { activityStats, goalProgress } from "@/lib/progress";
import { formatDate, lastDayOfMonth, weekForDate, weeksOfMonth } from "@/lib/dates";
import { useJourney, useToday } from "@/lib/hooks";
import { relabel } from "@/content/journeys";
import { ANNUAL_EXTRA_PROMPTS, MONTHLY_EXTRA_PROMPTS, MONTH_NAMES, REFLECTION_PROMPTS, REFLECTION_SETS, STATUS_LABELS } from "@/content/planner";
import { ReflectionForm } from "@/components/reflection-form";
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, ScriptureQuote, SectionTitle, SelectField, Tabs } from "@/components/ui";

type Kind = "weekly" | "monthly" | "quarterly" | "annual" | "review" | "all";
const prompt = (k: string) => [...REFLECTION_PROMPTS, ...MONTHLY_EXTRA_PROMPTS, ...ANNUAL_EXTRA_PROMPTS].find((p) => p.key === k)!;

function ReflectionsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const year = useStore((s) => s.plan!.year);
  const data = useStore((s) => s.data);
  const today = useToday();
  const journey = useJourney();
  const inYear = today.startsWith(String(year));
  const anchor = inYear ? today : `${year}-01-07`;
  const kind = (params.get("kind") as Kind) || "weekly";
  const currentWeek = weekForDate(anchor);
  const curMonth = Number(anchor.slice(5, 7));

  const weeks = useMemo(() => Array.from({ length: 12 }, (_, i) => weeksOfMonth(year, i + 1)).flat(), [year]);
  const defaultPeriod = kind === "weekly" ? currentWeek.start : kind === "monthly" ? `${year}-${String(curMonth).padStart(2, "0")}` : kind === "quarterly" ? `${year}-Q${Math.ceil(curMonth / 3)}` : String(year);
  const period = params.get("period") || defaultPeriod;
  const setKind = (k: Kind) => router.replace(`/reflections?kind=${k}`, { scroll: false });
  const setPeriod = (p: string) => router.replace(`/reflections?kind=${kind}&period=${p}`, { scroll: false });

  const range = useMemo(() => {
    if (kind === "weekly") { const w = weeks.find((x) => x.start === period) ?? currentWeek; return { from: w.start, to: w.end }; }
    if (kind === "monthly") { const m = Number(period.slice(5, 7)) || curMonth; return { from: `${year}-${String(m).padStart(2, "0")}-01`, to: lastDayOfMonth(year, m) }; }
    if (kind === "quarterly") { const q = Number(period.slice(-1)) || 1; return { from: `${year}-${String(q * 3 - 2).padStart(2, "0")}-01`, to: lastDayOfMonth(year, q * 3) }; }
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }, [kind, period, weeks, currentWeek, curMonth, year]);

  const stats = activityStats(data.activities.filter((a) => !a.parent_activity_id), data.recurring_activities, range);
  const milestonesDone = data.milestones.filter((m) => m.completed && m.completed_at && m.completed_at.slice(0, 10) >= range.from && m.completed_at.slice(0, 10) <= range.to);
  const goalsDone = data.goals.filter((g) => g.status === "completed" && (!g.completed_at || (g.completed_at.slice(0, 10) >= range.from && g.completed_at.slice(0, 10) <= range.to)));
  const answered = data.prayers.filter((p) => p.answered && p.answered_at && p.answered_at.slice(0, 10) >= range.from && p.answered_at.slice(0, 10) <= range.to);

  const prompts = relabel(journey,
    kind === "weekly" ? REFLECTION_SETS.weekly.map(prompt)
    : kind === "monthly" ? [prompt("wins"), ...REFLECTION_SETS.monthly.map(prompt), prompt("adjusting"), prompt("accountability")]
    : kind === "quarterly" ? REFLECTION_SETS.quarterly.map(prompt)
    : [prompt("biggest_growth"), ...REFLECTION_SETS.annual.map(prompt), prompt("next")]);

  return (
    <div>
      <PageHeader eyebrow="Reflect & Grow" title="Reflections" subtitle="Celebrate progress, learn from obstacles, and carry wisdom forward. Progress matters more than perfection." />
      <Tabs label="Reflection type" value={kind} onChange={setKind} tabs={[{ value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }, { value: "quarterly", label: "Quarterly" }, { value: "annual", label: "Year in Review" }, { value: "review", label: "Review goals" }, { value: "all", label: "All entries" }]} />

      {kind === "review" ? <ReviewGoals /> : kind === "all" ? <AllEntries /> : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <div className="mb-4 max-w-xs">
              {kind === "weekly" && <SelectField label="Week" value={period} onChange={setPeriod} options={weeks.map((w) => ({ value: w.start, label: `${MONTH_NAMES[w.month - 1]} · Week ${w.index} (${formatDate(w.start)} – ${formatDate(w.end)})` }))} />}
              {kind === "monthly" && <SelectField label="Month" value={period} onChange={setPeriod} options={MONTH_NAMES.map((m, i) => ({ value: `${year}-${String(i + 1).padStart(2, "0")}`, label: m }))} />}
              {kind === "quarterly" && <SelectField label="Quarter" value={period} onChange={setPeriod} options={[1, 2, 3, 4].map((q) => ({ value: `${year}-Q${q}`, label: `Q${q} · ${MONTH_NAMES[q * 3 - 3]}–${MONTH_NAMES[q * 3 - 1]}` }))} />}
              {kind === "annual" && <p className="display text-3xl">The Year in Review · {year}</p>}
            </div>
            <ReflectionForm key={`${kind}-${period}`} kind={kind} periodKey={period} prompts={prompts} />
          </Card>
          <aside className="space-y-4">
            <Card>
              <SectionTitle>{kind === "annual" ? "Goals accomplished" : "What you did"}</SectionTitle>
              <ProgressBar value={stats.percent} label="Activities completed" tone="sage" />
              <p className="mt-1 text-sm text-muted">{stats.done} of {stats.total} activities completed</p>
              {goalsDone.length > 0 && <ul className="mt-3 space-y-1 text-sm">{goalsDone.map((g) => <li key={g.id}>🏆 <Link href={`/goals/${g.id}`} className="hover:underline">{g.title}</Link></li>)}</ul>}
              {milestonesDone.length > 0 && <ul className="mt-3 space-y-1 text-sm">{milestonesDone.map((m) => <li key={m.id}>✓ {m.title}</li>)}</ul>}
              {answered.length > 0 && <><p className="eyebrow mt-4">{journey.terms.answeredPlural}</p><ul className="mt-1 space-y-1 text-sm">{answered.map((p) => <li key={p.id}>🙏 {p.title ?? p.body.slice(0, 60)}</li>)}</ul></>}
              {goalsDone.length + milestonesDone.length + answered.length === 0 && <p className="mt-3 text-sm text-muted">Small steps still count. What moved forward, even a little?</p>}
            </Card>
            <PageInspiration slot={kind === "annual" ? "reflect-annual" : "reflect-weekly"} />
            {kind !== "weekly" && <p className="text-sm text-muted">Ready to adjust? <Link href="/reflections?kind=review" className="text-gold-ink underline">Review unfinished goals</Link>.</p>}
          </aside>
        </div>
      )}
    </div>
  );
}

function ReviewGoals() {
  const data = useStore((s) => s.data);
  const year = useStore((s) => s.plan!.year);
  const { patch } = useStore.getState();
  const unfinished = data.goals.filter((g) => g.status !== "completed" && !(g.status === "deferred" && !g.deferred_to_year && g.focus_answers?.released));
  if (!unfinished.length) return <EmptyState title="Every goal is complete or released">What a season. Take time to celebrate.</EmptyState>;
  return (
    <div className="space-y-4">
      <p className="text-muted">For each unfinished goal, choose what's right for this season. There's no wrong answer.</p>
      <ul className="grid gap-4 md:grid-cols-2">
        {unfinished.map((g) => {
          const months = data.goal_months.filter((gm) => gm.goal_id === g.id).map((gm) => gm.month);
          return (
            <li key={g.id}>
              <Card className="!p-5">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/goals/${g.id}`} className="display text-2xl hover:text-gold-ink">{g.title}</Link>
                  <Badge>{STATUS_LABELS[g.status]}</Badge>
                </div>
                <div className="mt-2 flex items-center gap-3"><ProgressBar value={goalProgress(g, data.milestones)} label={`${g.title} progress`} /><span className="text-sm">{goalProgress(g, data.milestones)}%</span></div>
                <p className="mt-1 text-xs text-muted">{months.length ? `Planned: ${months.map((m) => MONTH_NAMES[m - 1].slice(0, 3)).join(", ")}` : "Not on the roadmap"}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="soft" onClick={() => { setGoalStatus(g, "in_progress"); useStore.getState().toast(`Continuing “${g.title}”.`, "success"); }}>Continue</Button>
                  <label className="inline-flex items-center gap-1 text-sm">
                    <span className="sr-only">Reschedule {g.title} to</span>
                    <select className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm min-h-9" value="" onChange={(e) => { if (!e.target.value) return; const to = Number(e.target.value); months.forEach((m) => moveGoalToMonth(g.id, m, null)); moveGoalToMonth(g.id, null, to); useStore.getState().toast(`Rescheduled to ${MONTH_NAMES[to - 1]}.`, "success"); }}>
                      <option value="">Reschedule…</option>
                      {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                    </select>
                  </label>
                  <Link href={`/goals/${g.id}`} className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-sm hover:border-gold">Revise</Link>
                  <Button size="sm" variant="ghost" onClick={() => { patch("goals", g.id, { status: "deferred", deferred_to_year: year + 1 }); }}>Carry to {year + 1}</Button>
                  <Button size="sm" variant="ghost" onClick={() => { patch("goals", g.id, { status: "deferred", deferred_to_year: null, focus_answers: { ...g.focus_answers, released: new Date().toISOString().slice(0, 10) } }); useStore.getState().toast("Released with grace. It's okay to let things go.", "info"); }}>Release</Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AllEntries() {
  const reflections = useStore((s) => s.data.reflections);
  const goals = useStore((s) => s.data.goals);
  const list = [...reflections].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (!list.length) return <EmptyState title="No reflections yet">Start with this week — what worked, and what needs to shift?</EmptyState>;
  return (
    <ul className="space-y-3">
      {list.map((r) => {
        const answers = Object.entries(r.answers ?? {}).filter(([, v]) => v);
        const g = goals.find((x) => x.id === r.goal_id);
        const href = ["weekly", "monthly", "quarterly", "annual"].includes(r.kind) ? `/reflections?kind=${r.kind}&period=${r.period_key}` : r.kind === "gratitude" ? "/faith?tab=gratitude" : r.kind === "affirmation" ? "/faith?tab=affirmations" : "/faith?tab=scripture";
        return (
          <li key={r.id}>
            <Link href={href} className="block rounded-2xl border border-line bg-surface p-4 shadow-card hover:border-gold">
              <div className="flex flex-wrap items-center gap-2"><Badge tone="gold">{r.kind}</Badge><span className="text-xs text-muted">{r.period_key ?? formatDate(r.created_at.slice(0, 10))}</span>{g && <span className="text-xs text-gold-ink">{g.title}</span>}</div>
              {r.body && <p className="mt-2 line-clamp-3">{r.body}</p>}
              {answers.slice(0, 2).map(([k, v]) => <p key={k} className="mt-2 line-clamp-2 text-sm"><span className="text-muted">{prompt(k)?.label ?? k} </span>{v}</p>)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function ReflectionsPage() {
  return <Suspense><ReflectionsInner /></Suspense>;
}
