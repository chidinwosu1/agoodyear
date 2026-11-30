"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Star, Wand2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { ensureMonthlyPlan, ensureWeeklyPlan, moveGoalToMonth, setPrimaryForMonth } from "@/lib/actions";
import { activityStats, goalProgress, monthProgress } from "@/lib/progress";
import { formatDate, lastDayOfMonth, monthGrid, weeksOfMonth, type WeekInfo } from "@/lib/dates";
import { suggestWeekActivities } from "@/lib/assistant";
import { useJourney, useToday } from "@/lib/hooks";
import { agenda } from "@/lib/agenda";
import { MONTHLY_EXTRA_PROMPTS, MONTH_NAMES, REFLECTION_PROMPTS, REFLECTION_SETS } from "@/content/planner";
import { monthlyInspiration, relabel, weeklyInspiration } from "@/content/journeys";
import { InspirationPicker, InspirationQuote } from "@/components/inspiration";
import type { MonthlyPlan } from "@/lib/types";
import { ActivityRow, HabitRow, useActivityEditor } from "@/components/activities";
import { railStyle } from "@/components/app-shell";
import { ReflectionForm } from "@/components/reflection-form";
import { AutoField, Badge, Button, Card, Check, cx, EmptyState, IconButton, Modal, PageHeader, ProgressBar, ScriptureQuote, SectionTitle, SelectField } from "@/components/ui";

function MonthWorkspace() {
  const { month: raw } = useParams<{ month: string }>();
  const month = Number(raw);
  const router = useRouter();
  const params = useSearchParams();
  const year = useStore((s) => s.plan!.year);
  const data = useStore((s) => s.data);
  const { patch, insert } = useStore.getState();
  const editor = useActivityEditor();
  const today = useToday();
  const mp = data.monthly_plans.find((m) => m.month === month);
  const weeks = useMemo(() => weeksOfMonth(year, month), [year, month]);
  const defaultWeek = weeks.find((w) => w.start <= today && w.end >= today)?.start ?? weeks[0].start;
  const selectedWeek = params.get("week") && weeks.some((w) => w.start === params.get("week")) ? params.get("week")! : defaultWeek;

  if (!Number.isInteger(month) || month < 1 || month > 12) return <EmptyState title="That month doesn't exist" />;

  const set = (fields: Partial<MonthlyPlan>) => {
    const row = useStore.getState().data.monthly_plans.find((m) => m.month === month) ?? ensureMonthlyPlan(month);
    if (row) patch("monthly_plans", row.id, fields);
  };

  const gms = data.goal_months.filter((gm) => gm.month === month);
  const primaryGm = gms.find((gm) => gm.role === "primary");
  const primary = primaryGm ? data.goals.find((g) => g.id === primaryGm.goal_id) : undefined;
  const supporting = gms.filter((gm) => gm.role !== "primary").map((gm) => data.goals.find((g) => g.id === gm.goal_id)).filter(Boolean);
  const monthGoalIds = new Set(gms.map((gm) => gm.goal_id));
  const milestones = data.milestones.filter((m) => m.month === month);
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = lastDayOfMonth(year, month);
  const acts = data.activities.filter((a) => !a.parent_activity_id && a.scheduled_date && a.scheduled_date >= start && a.scheduled_date <= end).sort((a, b) => a.scheduled_date!.localeCompare(b.scheduled_date!));
  const stats = activityStats(acts);
  const journey = useJourney();
  const suggested = monthlyInspiration(journey, month);
  const checkin = data.checkins.find((c) => c.date >= start && c.date <= end && c.partner_id === mp?.checkin_partner_id);

  function setCheckin(partnerId: string | null, date: string | null) {
    set({ checkin_partner_id: partnerId, checkin_date: date });
    if (partnerId && date) {
      if (checkin) patch("checkins", checkin.id, { partner_id: partnerId, date });
      else insert("checkins", { partner_id: partnerId, date, goal_id: primary?.id ?? null });
    }
  }

  return (
    <div className="space-y-6" style={railStyle(month)}>
      <div className="flex items-center justify-between">
        <Link href="/plan" className="text-sm text-muted hover:text-ink">← Annual plan</Link>
        <div className="flex gap-1">
          <IconButton label="Previous month" disabled={month === 1} onClick={() => router.push(`/plan/${month - 1}`)} className="disabled:opacity-30"><ChevronLeft size={18} /></IconButton>
          <IconButton label="Next month" disabled={month === 12} onClick={() => router.push(`/plan/${month + 1}`)} className="disabled:opacity-30"><ChevronRight size={18} /></IconButton>
        </div>
      </div>
      <PageHeader title={<>{MONTH_NAMES[month - 1]} <span className="font-semibold text-muted">/ Monthly Focus</span></>} subtitle="One theme. One clear goal. A practical plan for progress." />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <AutoField label="My theme this month" value={mp?.theme_text} onSave={(v) => set({ theme_text: v || null })} placeholder="e.g. Building a Foundation" />
              <SelectField label="Connected theme" value={mp?.theme_id ?? ""} onChange={(v) => set({ theme_id: v || null })} options={[{ value: "", label: "None" }, ...data.themes.map((t) => ({ value: t.id, label: t.name }))]} />
            </div>
            <div className="mt-5">
              <p className="mb-1.5 text-sm font-medium">My one main monthly goal</p>
              <p className="-mt-1 mb-2 text-xs text-muted">What outcome would make this month a meaningful success?</p>
              {primary ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold bg-gold-soft/50 p-3">
                  <Link href={`/goals/${primary.id}`} className="flex items-center gap-2 font-medium hover:underline"><Star size={16} className="fill-gold text-gold" /> {primary.title}</Link>
                  <span className="text-sm tabular-nums">{goalProgress(primary, data.milestones)}%</span>
                </div>
              ) : (
                <SelectField label="Choose the primary goal" hideLabel value="" onChange={(v) => { if (!v) return; if (!monthGoalIds.has(v)) moveGoalToMonth(v, null, month); setPrimaryForMonth(month, v); }}
                  options={[{ value: "", label: "Choose a goal…" }, ...data.goals.filter((g) => g.status !== "deferred" && g.status !== "completed").map((g) => ({ value: g.id, label: g.title }))]} />
              )}
            </div>
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium">Supporting goals</p>
              <ul className="flex flex-wrap gap-2">
                {supporting.map((g) => (
                  <li key={g!.id} className="flex items-center gap-1 rounded-full border border-line py-1 pl-3 pr-1 text-sm">
                    <Link href={`/goals/${g!.id}`} className="hover:underline">{g!.title}</Link>
                    <button type="button" className="px-1 text-xs text-muted hover:text-gold-ink" onClick={() => setPrimaryForMonth(month, g!.id)} aria-label={`Make ${g!.title} primary`}><Star size={12} /></button>
                    <IconButton label={`Remove ${g!.title} from ${MONTH_NAMES[month - 1]}`} className="!h-7 !w-7" onClick={() => moveGoalToMonth(g!.id, month, null)}><X size={12} /></IconButton>
                  </li>
                ))}
                <li>
                  <select aria-label="Add a supporting goal" className="rounded-full border border-dashed border-line bg-surface px-3 py-1.5 text-sm text-muted" value="" onChange={(e) => e.target.value && moveGoalToMonth(e.target.value, null, month)}>
                    <option value="">+ Add supporting goal</option>
                    {data.goals.filter((g) => !monthGoalIds.has(g.id) && g.status !== "deferred" && g.status !== "completed").map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                  </select>
                </li>
              </ul>
            </div>
            <AutoField className="mt-5" multiline label="Why this matters" hint="Connect this goal to your bigger vision." value={mp?.why} onSave={(v) => set({ why: v || null })} />
          </Card>

          <Card>
            <SectionTitle>Monthly milestones</SectionTitle>
            {milestones.length === 0 ? <p className="text-sm text-muted">Milestones assigned to {MONTH_NAMES[month - 1]} appear here. Add them from a goal.</p> : (
              <ul className="space-y-1.5">
                {milestones.map((m) => {
                  const g = data.goals.find((x) => x.id === m.goal_id);
                  return (
                    <li key={m.id} className="flex items-center gap-3">
                      <Check checked={m.completed} onChange={(v) => patch("milestones", m.id, { completed: v, completed_at: v ? new Date().toISOString() : null })} label={m.title} className={cx(m.completed && "text-muted line-through")} />
                      {g && <Link href={`/goals/${g.id}`} className="ml-auto text-xs text-gold-ink hover:underline">{g.title}</Link>}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><ProgressBar value={monthProgress(month, data)} label="Monthly milestone progress" /><p className="mt-1 text-xs text-muted">Monthly progress · {monthProgress(month, data)}%</p></div>
              <div><ProgressBar value={stats.percent} label="Monthly activities completed" tone="sage" /><p className="mt-1 text-xs text-muted">{stats.done} of {stats.total} activities completed</p></div>
            </div>
          </Card>

          {/* Weeks */}
          <section aria-labelledby="weeks-h">
            <h2 id="weeks-h" className="eyebrow mb-3 !text-[0.75rem]">Weekly planning</h2>
            <div role="tablist" aria-label="Weeks" className="mb-4 flex gap-1 overflow-x-auto">
              {weeks.map((w) => (
                <Link key={w.start} role="tab" aria-selected={w.start === selectedWeek} href={`/plan/${month}?week=${w.start}`} scroll={false}
                  className={cx("shrink-0 rounded-2xl border px-3 py-2 text-sm min-h-11", w.start === selectedWeek ? "border-ink bg-ink text-bg" : "border-line bg-surface text-muted")}>
                  <span className="block font-medium">Week {w.index}</span>
                  <span className="text-xs opacity-80">{formatDate(w.start)} – {formatDate(w.end)}</span>
                </Link>
              ))}
            </div>
            <WeekPanel key={selectedWeek} week={weeks.find((w) => w.start === selectedWeek)!} primaryGoalId={primary?.id ?? null} onEdit={editor.edit} onAdd={(d) => editor.open(d)} />
          </section>
        </div>

        <div className="space-y-6">
          <Card>
            <SectionTitle>{journey.terms.inspirationOfMonth}</SectionTitle>
            <InspirationQuote item={mp?.scripture_text ? { text: mp.scripture_text, source: mp.scripture_ref } : suggested} />
            <div className="mt-3"><InspirationPicker label={`Choose ${journey.terms.inspiration.toLowerCase()}`} text={mp?.scripture_text ?? null} source={mp?.scripture_ref ?? null} suggested={suggested} onChange={(v) => set({ scripture_text: v.text, scripture_ref: v.source })} /></div>
            <AutoField className="mt-3" multiline label={journey.terms.monthlyCommitment} value={mp?.prayer} onSave={(v) => set({ prayer: v || null })} placeholder={journey.terms.monthlyCommitmentPlaceholder} />
          </Card>

          <Card>
            <SectionTitle>Accountability check-in</SectionTitle>
            {data.accountability_partners.length === 0 ? (
              <p className="text-sm text-muted">Add someone to your <Link href="/faith?tab=circle" className="text-gold-ink underline">accountability circle</Link> to schedule a check-in.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <SelectField label="Partner" value={mp?.checkin_partner_id ?? ""} onChange={(v) => setCheckin(v || null, mp?.checkin_date ?? null)} options={[{ value: "", label: "Choose…" }, ...data.accountability_partners.map((p) => ({ value: p.id, label: p.name }))]} />
                <AutoField type="date" label="Date" value={mp?.checkin_date} onSave={(v) => setCheckin(mp?.checkin_partner_id ?? null, v || null)} />
              </div>
            )}
            {checkin && (
              <div className="mt-3">
                <Check checked={checkin.completed} onChange={(v) => patch("checkins", checkin.id, { completed: v })} label="Check-in completed" />
                <AutoField className="mt-2" multiline rows={2} label="Check-in notes" value={checkin.notes} onSave={(v) => patch("checkins", checkin.id, { notes: v || null })} />
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => editor.open({ scheduled_date: start < today && today <= end ? today : start, goal_id: primary?.id ?? null })}><Plus size={14} /> Add</Button>}>Calendar</SectionTitle>
            <MiniMonth year={year} month={month} today={today} />
            <ul className="mt-4 max-h-80 space-y-0.5 overflow-y-auto">
              {acts.length === 0 ? <li className="text-sm text-muted">No activities scheduled yet.</li> : acts.map((a) => <ActivityRow key={a.id} a={a} onEdit={editor.edit} />)}
            </ul>
          </Card>

          <Card className="bg-blush-soft/40">
            <SectionTitle>{MONTH_NAMES[month - 1]} / Reflect & Reset</SectionTitle>
            <p className="mb-3 text-sm text-muted">Celebrate progress, learn from obstacles, and carry wisdom forward.</p>
            <ReflectionForm kind="monthly" periodKey={`${year}-${String(month).padStart(2, "0")}`}
              prompts={relabel(journey, [MONTHLY_EXTRA_PROMPTS[0], ...REFLECTION_SETS.monthly.map((k) => REFLECTION_PROMPTS.find((p) => p.key === k)!), MONTHLY_EXTRA_PROMPTS[1], MONTHLY_EXTRA_PROMPTS[2]].filter((p, i, arr) => arr.findIndex((x) => x.key === p.key) === i))} rows={2} />
          </Card>
        </div>
      </div>
      {editor.element}
    </div>
  );
}

function MiniMonth({ year, month, today }: { year: number; month: number; today: string }) {
  const data = useStore((s) => s.data);
  const grid = monthGrid(year, month);
  const items = agenda(data, grid[0], grid[41]);
  const count = (d: string) => items.filter((i) => i.date === d).length;
  return (
    <div>
      <div className="grid grid-cols-7 text-center text-[0.65rem] font-semibold text-muted">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-0.5">
        {grid.map((d) => {
          const inMonth = Number(d.slice(5, 7)) === month;
          const n = count(d);
          return (
            <Link key={d} href={`/calendar?view=day&date=${d}`} aria-label={`${formatDate(d, { month: "long", day: "numeric" })}: ${n} items`}
              className={cx("flex aspect-square flex-col items-center justify-center rounded-lg text-xs", inMonth ? "text-ink hover:bg-surface-2" : "text-muted/50", d === today && "ring-1 ring-gold")}>
              {Number(d.slice(8))}
              {inMonth && n > 0 && <span className="mt-0.5 h-1 w-1 rounded-full bg-gold" aria-hidden />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function WeekPanel({ week, primaryGoalId, onEdit, onAdd }: { week: WeekInfo; primaryGoalId: string | null; onEdit: (a: never) => void; onAdd: (d: { scheduled_date: string; goal_id: string | null; is_priority?: boolean }) => void }) {
  const data = useStore((s) => s.data);
  const year = useStore((s) => s.plan!.year);
  const { patch, insertMany } = useStore.getState();
  const wp = data.weekly_plans.find((w) => w.week_start === week.start);
  const set = (fields: Parameters<typeof patch<"weekly_plans">>[2]) => {
    const row = useStore.getState().data.weekly_plans.find((w) => w.week_start === week.start) ?? ensureWeeklyPlan(week.start, week.month);
    if (row) patch("weekly_plans", row.id, fields);
  };
  const goalId = wp?.goal_id ?? primaryGoalId;
  const goal = goalId ? data.goals.find((g) => g.id === goalId) : undefined;
  const items = agenda(data, week.start, week.end, { includeInactive: true });
  const acts = items.filter((i) => i.kind === "activity").map((i) => (i as { activity: (typeof data.activities)[number] }).activity);
  const priorities = acts.filter((a) => a.is_priority);
  const others = acts.filter((a) => !a.is_priority);
  const habits = data.recurring_activities.filter((r) => items.some((i) => i.kind === "habit" && i.recurring.id === r.id));
  const stats = activityStats(data.activities.filter((a) => !a.parent_activity_id), data.recurring_activities, { from: week.start, to: week.end });
  const weekOfYear = Math.floor((new Date(week.start).getTime() - new Date(`${year}-01-01`).getTime()) / (7 * 86400000));
  const journey = useJourney();
  const verse = weeklyInspiration(journey, weekOfYear);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const monthGoals = data.goal_months.filter((gm) => gm.month === week.month).map((gm) => data.goals.find((g) => g.id === gm.goal_id)).filter(Boolean);

  function addSuggestions() {
    const ms = data.milestones.find((m) => m.goal_id === goal?.id && m.month === week.month && !m.completed);
    insertMany("activities", picked.map((title, i) => ({ title, goal_id: goal?.id ?? null, milestone_id: ms?.id ?? null, scheduled_date: addDaysLocal(week.start, Math.min(i * 2, 6)), is_priority: true, sort_order: i })));
    setSuggestions(null);
  }

  return (
    <Card>
      <p className="eyebrow">{MONTH_NAMES[week.month - 1]} / Week {week.index} · {formatDate(week.start)} – {formatDate(week.end)}</p>
      <p className="mb-4 text-sm text-muted">Small consistent actions move the monthly goal forward.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoField label="Weekly focus" value={wp?.focus} onSave={(v) => set({ focus: v || null })} />
        <SelectField label="Associated monthly goal" value={goalId ?? ""} onChange={(v) => set({ goal_id: v || null })} options={[{ value: "", label: "None" }, ...(monthGoals.length ? monthGoals : data.goals).map((g) => ({ value: g!.id, label: g!.title }))]} />
        <AutoField className="sm:col-span-2" multiline rows={2} label="My weekly outcome" hint="What needs to be true by the end of this week?" value={wp?.outcome} onSave={(v) => set({ outcome: v || null })} />
      </div>

      <div className="mt-6">
        <SectionTitle action={<div className="flex gap-1">
          {goal && <Button size="sm" variant="ghost" onClick={() => { const s = suggestWeekActivities(goal, week.index - 1, acts.map((a) => a.title)); setSuggestions(s); setPicked(s); }}><Wand2 size={14} /> Suggest</Button>}
          <Button size="sm" variant="ghost" onClick={() => onAdd({ scheduled_date: week.start, goal_id: goal?.id ?? null, is_priority: true })}><Plus size={14} /> Add</Button>
        </div>}>Action steps · priorities</SectionTitle>
        <p className="-mt-2 mb-2 text-xs text-muted">Choose tasks that directly support your monthly goal.</p>
        {priorities.length === 0 ? <p className="text-sm text-muted">No priority activities yet.</p> : <ul>{priorities.map((a) => <ActivityRow key={a.id} a={a} onEdit={onEdit as never} />)}</ul>}
        {(others.length > 0 || habits.length > 0) && (
          <>
            <p className="eyebrow mb-1 mt-4">Also scheduled</p>
            <ul>
              {habits.map((r) => <HabitRow key={r.id} r={r} date={items.find((i) => i.kind === "habit" && i.recurring.id === r.id)!.date} />)}
              {others.map((a) => <ActivityRow key={a.id} a={a} onEdit={onEdit as never} />)}
            </ul>
          </>
        )}
        <div className="mt-4"><ProgressBar value={stats.percent} label="Weekly progress" tone="sage" /><p className="mt-1 text-xs text-muted">Progress summary · {stats.done} of {stats.total} completed{stats.total && stats.done < stats.total ? " — every step counts." : ""}</p></div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <AutoField multiline rows={2} label="Accountability reminder" hint="Schedule / confirm your check-in." value={wp?.accountability_note} onSave={(v) => set({ accountability_note: v || null })} />
        <AutoField type="date" label="Check-in date / time" value={wp?.checkin_date} onSave={(v) => set({ checkin_date: v || null })} />
      </div>

      <div className="mt-6 rounded-2xl bg-surface-2/60 p-4">
        <p className="eyebrow mb-2">Weekly reflection</p>
        <ReflectionForm kind="weekly" periodKey={week.start} prompts={relabel(journey, REFLECTION_SETS.weekly.map((k) => REFLECTION_PROMPTS.find((p) => p.key === k)!))} rows={2} goalId={goal?.id} />
      </div>
      <InspirationQuote className="mt-5" item={verse} />

      <Modal open={!!suggestions} onClose={() => setSuggestions(null)} title="Suggested activities"
        footer={<><Button variant="ghost" onClick={() => setSuggestions(null)}>Cancel</Button><Button variant="primary" disabled={!picked.length} onClick={addSuggestions}>Add {picked.length} to this week</Button></>}>
        <p className="mb-3 text-sm text-muted">Based on “{goal?.title}”. Choose what fits — nothing is added until you confirm.</p>
        <ul className="space-y-2">
          {suggestions?.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <Check checked={picked.includes(s)} onChange={(v) => setPicked(v ? [...picked, s] : picked.filter((x) => x !== s))} label={s} hideLabel />
              <input aria-label={`Suggestion ${i + 1}`} className="field !py-1.5" value={s} onChange={(e) => { const next = [...suggestions]; next[i] = e.target.value; setSuggestions(next); setPicked(picked.map((p) => (p === s ? e.target.value : p))); }} />
            </li>
          ))}
        </ul>
        {goal && <p className="mt-3 text-xs text-muted"><Badge>Tip</Badge> Activities stay connected to “{goal.title}”.</p>}
      </Modal>
    </Card>
  );
}

function addDaysLocal(d: string, n: number) {
  const x = new Date(`${d}T12:00:00`);
  x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

export default function MonthPage() {
  return <Suspense><MonthWorkspace /></Suspense>;
}
