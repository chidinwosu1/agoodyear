"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, CalendarPlus, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { deferGoalToNextYear, deleteGoal, moveGoalToMonth, setGoalStatus, setGoalThemes, setPrimaryForMonth } from "@/lib/actions";
import { activityStats, goalProgress } from "@/lib/progress";
import { priorityScore, recommendedGroup, SCORE_FACTORS } from "@/lib/planning";
import { FOCUS_QUESTIONS, MONTH_NAMES, MONTH_SHORT, PRIORITY_GROUPS, STATUS_LABELS } from "@/content/planner";
import { PLANNER_SCRIPTURES, findScripture } from "@/content/scriptures";
import type { Goal, GoalStatus, Milestone, PriorityGroup } from "@/lib/types";
import { ActivityRow, HabitRow, useActivityEditor } from "@/components/activities";
import { useCategoryOptions } from "@/components/quick-wish";
import { statusTone } from "@/components/goal-bits";
import { AutoField, Badge, Button, Card, Check, cx, EmptyState, IconButton, ProgressBar, ProgressRing, ScriptureQuote, SectionTitle, SelectField } from "@/components/ui";
import { useToday } from "@/lib/hooks";
import { formatDate } from "@/lib/dates";

export default function GoalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const goal = useStore((s) => s.data.goals.find((g) => g.id === id));
  const router = useRouter();
  if (!goal) {
    return <EmptyState title="We couldn't find that goal" action={<Link href="/goals" className="underline">Back to goals</Link>}>It may have been deleted.</EmptyState>;
  }
  return <GoalDetail goal={goal} onDeleted={() => router.push("/goals")} />;
}

function GoalDetail({ goal, onDeleted }: { goal: Goal; onDeleted: () => void }) {
  const data = useStore((s) => s.data);
  const year = useStore((s) => s.plan?.year ?? new Date().getFullYear());
  const { patch, insert, remove } = useStore.getState();
  const catOptions = useCategoryOptions();
  const editor = useActivityEditor();
  const today = useToday();
  const set = (fields: Partial<Goal>) => patch("goals", goal.id, fields);

  const milestones = useMemo(() => data.milestones.filter((m) => m.goal_id === goal.id).sort((a, b) => (a.month ?? 13) - (b.month ?? 13) || a.sort_order - b.sort_order), [data.milestones, goal.id]);
  const activities = useMemo(() => data.activities.filter((a) => a.goal_id === goal.id && !a.parent_activity_id).sort((a, b) => (a.scheduled_date ?? "9").localeCompare(b.scheduled_date ?? "9")), [data.activities, goal.id]);
  const habits = data.recurring_activities.filter((r) => r.goal_id === goal.id);
  const themeIds = data.goal_themes.filter((gt) => gt.goal_id === goal.id).map((gt) => gt.theme_id);
  const months = data.goal_months.filter((gm) => gm.goal_id === goal.id);
  const prayers = data.prayers.filter((p) => p.goal_id === goal.id);
  const reflections = data.reflections.filter((r) => r.goal_id === goal.id);
  const progress = goalProgress(goal, data.milestones);
  const acts = activityStats(data.activities.filter((a) => a.goal_id === goal.id && !a.parent_activity_id));
  const score = priorityScore(goal.scores ?? {});
  const rec = recommendedGroup(goal.scores ?? {});
  const wish = goal.wishlist_item_id ? data.wishlist_items.find((w) => w.id === goal.wishlist_item_id) : null;
  const [newMs, setNewMs] = useState("");
  const [newMsMonth, setNewMsMonth] = useState("");
  const [prayer, setPrayer] = useState("");

  return (
    <div className="space-y-6">
      <Link href="/goals" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft size={14} /> All goals</Link>

      <header className="rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <p className="eyebrow text-gold-ink">Annual goal{themeIds.length ? ` · ${data.themes.find((t) => t.id === themeIds[0])?.name}` : ""}</p>
        <AutoField label="Goal title" hideLabel value={goal.title} onSave={(v) => set({ title: v.trim() })} required inputClassName="!border-transparent !bg-transparent !px-0 display !text-4xl sm:!text-5xl hover:!border-line focus:!border-gold" />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Badge tone={statusTone(goal.status)}>{STATUS_LABELS[goal.status]}</Badge>
          {goal.target_date && <Badge>Target: {formatDate(goal.target_date, { month: "long", day: "numeric" })}</Badge>}
          {goal.priority_group !== "unsorted" && <Badge tone="blush">{PRIORITY_GROUPS.find((p) => p.key === goal.priority_group)?.label}</Badge>}
          {wish && <Badge tone="sage">From your wishlist</Badge>}
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <ProgressRing value={progress} size={96} label="Goal progress" />
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">Goal achievement · {progress}%</p>
              <p className="text-xs text-muted">{goal.progress_type === "measurable" ? "Based on your actual value vs. target." : goal.progress_type === "milestone" ? (milestones.length ? `${milestones.filter((m) => m.completed).length} of ${milestones.length} milestones reached.` : "Add milestones to track progress.") : "Based on your own assessment."}</p>
            </div>
            <div>
              <ProgressBar value={acts.percent} label="Activity completion" tone="sage" />
              <p className="mt-1 text-xs text-muted">{acts.done} of {acts.total} activities completed · activity completion is tracked separately from achieving the outcome.</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {/* Progress */}
          <Card>
            <SectionTitle>Measuring progress</SectionTitle>
            <SelectField label="Progress type" value={goal.progress_type} onChange={(v) => set({ progress_type: (v || "milestone") as Goal["progress_type"] })}
              options={[{ value: "milestone", label: "Milestones" }, { value: "measurable", label: "A measurable number" }, { value: "qualitative", label: "My own assessment" }]} />
            {goal.progress_type === "measurable" && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                <AutoField label="Current" type="number" min={0} value={goal.current_value} onSave={(v) => set({ current_value: v === "" ? null : Number(v) })} />
                <AutoField label="Target" type="number" min={0} value={goal.target_value} onSave={(v) => set({ target_value: v === "" ? null : Number(v) })} />
                <AutoField label="Unit" value={goal.unit} onSave={(v) => set({ unit: v || null })} placeholder="$, books…" />
              </div>
            )}
            {goal.progress_type !== "measurable" && (goal.progress_type === "qualitative" || milestones.length === 0) && (
              <div className="mt-4">
                <label htmlFor="manual" className="mb-1.5 block text-sm font-medium">How far along do you feel? · {goal.manual_progress}%</label>
                <input id="manual" type="range" min={0} max={100} step={5} value={goal.manual_progress} onChange={(e) => set({ manual_progress: Number(e.target.value) })} className="w-full accent-[var(--gold)]" />
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {(["not_started", "in_progress", "on_hold", "completed"] as GoalStatus[]).map((s) => (
                <Button key={s} size="sm" variant={goal.status === s ? "primary" : "secondary"} onClick={() => setGoalStatus(goal, s)} aria-pressed={goal.status === s}>{STATUS_LABELS[s]}</Button>
              ))}
              <Button size="sm" variant={goal.status === "idea" ? "primary" : "ghost"} onClick={() => setGoalStatus(goal, "idea")}>Idea</Button>
              <Button size="sm" variant={goal.status === "deferred" ? "primary" : "ghost"} onClick={() => deferGoalToNextYear(goal.id)}>Defer to {year + 1}</Button>
            </div>
          </Card>

          {/* Roadmap */}
          <Card>
            <SectionTitle action={<Link href="/plan" className="text-sm text-gold-ink hover:underline">Open roadmap</Link>}>On your annual roadmap</SectionTitle>
            <p className="mb-3 text-sm text-muted">Tap months to assign this goal. A goal can span several months; ★ marks the month's primary focus.</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {MONTH_SHORT.map((m, i) => {
                const gm = months.find((x) => x.month === i + 1);
                return (
                  <div key={m} className="flex flex-col gap-1">
                    <button type="button" aria-pressed={!!gm} onClick={() => moveGoalToMonth(goal.id, gm ? i + 1 : null, gm ? null : i + 1)}
                      className={cx("rounded-xl border px-2 py-2 text-sm font-medium transition min-h-10", gm ? "border-gold bg-gold-soft text-gold-ink" : "border-line text-muted hover:border-gold/60")}>
                      {gm?.role === "primary" ? "★ " : ""}{m}
                    </button>
                    {gm && gm.role !== "primary" && <button type="button" className="text-[0.68rem] text-muted hover:text-gold-ink" onClick={() => setPrimaryForMonth(i + 1, goal.id)}>Make primary</button>}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Milestones */}
          <Card>
            <SectionTitle>Milestones</SectionTitle>
            {milestones.length === 0 && <p className="mb-3 text-sm text-muted">Break this goal into a few meaningful checkpoints. Each can live in a month on your roadmap.</p>}
            <ul className="space-y-2">
              {milestones.map((m) => <MilestoneRow key={m.id} m={m} goal={goal} onAddActivity={() => editor.open({ goal_id: goal.id, milestone_id: m.id, scheduled_date: today })} />)}
            </ul>
            <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_9rem_auto]" onSubmit={(e) => {
              e.preventDefault();
              if (!newMs.trim()) return;
              const month = newMsMonth ? Number(newMsMonth) : null;
              if (insert("milestones", { goal_id: goal.id, title: newMs.trim(), month, sort_order: milestones.length })) {
                if (month && !months.some((gm) => gm.month === month)) moveGoalToMonth(goal.id, null, month);
                setNewMs("");
              }
            }}>
              <input aria-label="New milestone" className="field" placeholder="e.g. Establish my savings plan" value={newMs} onChange={(e) => setNewMs(e.target.value)} />
              <select aria-label="Milestone month" className="field" value={newMsMonth} onChange={(e) => setNewMsMonth(e.target.value)}>
                <option value="">No month</option>
                {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <Button type="submit" variant="soft"><Plus size={16} /> Add</Button>
            </form>
          </Card>

          {/* Activities */}
          <Card>
            <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => editor.open({ goal_id: goal.id, scheduled_date: today })}><CalendarPlus size={14} /> Schedule</Button>}>Activities</SectionTitle>
            {activities.length + habits.length === 0 ? (
              <p className="text-sm text-muted">Activities are the specific actions that move this goal forward.</p>
            ) : (
              <ul className="space-y-0.5">
                {habits.map((r) => <HabitRow key={r.id} r={r} date={today} />)}
                {activities.map((a) => <ActivityRow key={a.id} a={a} showGoal={false} onEdit={editor.edit} />)}
              </ul>
            )}
          </Card>

          {/* Details */}
          <Card>
            <SectionTitle>The details</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <AutoField className="sm:col-span-2" multiline label="Description" value={goal.description} onSave={(v) => set({ description: v || null })} />
              <AutoField className="sm:col-span-2" multiline label="Why this matters" value={goal.why} onSave={(v) => set({ why: v || null })} />
              <AutoField multiline label="Desired outcome" value={goal.desired_outcome} onSave={(v) => set({ desired_outcome: v || null })} />
              <AutoField multiline label="Success criteria" hint="How will you know you've achieved it?" value={goal.success_criteria} onSave={(v) => set({ success_criteria: v || null })} />
              <AutoField type="date" label="Target completion date" value={goal.target_date} onSave={(v) => set({ target_date: v || null })} />
              <SelectField label="Estimated effort" value={goal.effort} onChange={(v) => set({ effort: (v || "medium") as Goal["effort"] })} options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]} />
              <AutoField type="number" min={0} label="Estimated cost ($)" value={goal.cost} onSave={(v) => set({ cost: v === "" ? null : Number(v) })} />
              <SelectField label="Life category" value={goal.category_id ?? ""} onChange={(v) => set({ category_id: v || null })} options={[{ value: "", label: "None" }, ...catOptions]} />
              <AutoField className="sm:col-span-2" multiline label="Required resources" value={goal.resources} onSave={(v) => set({ resources: v || null })} />
              <AutoField className="sm:col-span-2" label="Dependencies (notes)" value={goal.dependencies} onSave={(v) => set({ dependencies: v || null })} />
            </div>
            <fieldset className="mt-4">
              <legend className="mb-1.5 text-sm font-medium">Depends on these goals</legend>
              <div className="flex flex-wrap gap-1.5">
                {data.goals.filter((g) => g.id !== goal.id).map((g) => {
                  const on = goal.depends_on?.includes(g.id);
                  return <button key={g.id} type="button" aria-pressed={on} onClick={() => set({ depends_on: on ? goal.depends_on.filter((x) => x !== g.id) : [...(goal.depends_on ?? []), g.id] })}
                    className={cx("rounded-full border px-3 py-1 text-sm min-h-9", on ? "border-gold bg-gold-soft text-gold-ink" : "border-line text-muted")}>{g.title}</button>;
                })}
              </div>
            </fieldset>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Themes */}
          <Card>
            <SectionTitle action={<Link href="/goals/themes" className="text-sm text-gold-ink hover:underline">Manage</Link>}>Themes</SectionTitle>
            {data.themes.length === 0 ? <p className="text-sm text-muted">Create themes to group related goals.</p> : (
              <div className="flex flex-wrap gap-1.5">
                {data.themes.map((t) => {
                  const on = themeIds.includes(t.id);
                  return <button key={t.id} type="button" aria-pressed={on} onClick={() => setGoalThemes(goal.id, on ? themeIds.filter((x) => x !== t.id) : [...themeIds, t.id])}
                    className={cx("rounded-full border px-3 py-1 text-sm min-h-9", on ? "border-gold bg-gold-soft text-gold-ink" : "border-line text-muted")}>{t.name}</button>;
                })}
              </div>
            )}
          </Card>

          {/* Priority */}
          <Card>
            <SectionTitle>Priority</SectionTitle>
            <SelectField label="Priority group" value={goal.priority_group} onChange={(v) => set({ priority_group: (v || "unsorted") as PriorityGroup })}
              options={[{ value: "unsorted", label: "Not yet prioritized" }, ...PRIORITY_GROUPS.map((p) => ({ value: p.key, label: p.label }))]} />
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-medium text-gold-ink">Optional priority score {score != null && `· ${score}/5`}</summary>
              <div className="mt-3 space-y-3">
                {SCORE_FACTORS.map((f) => (
                  <div key={f.key}>
                    <label htmlFor={`score-${f.key}`} className="flex justify-between text-sm"><span>{f.label}</span><span className="text-muted">{goal.scores?.[f.key] ?? "–"}</span></label>
                    <input id={`score-${f.key}`} type="range" min={1} max={5} value={goal.scores?.[f.key] ?? 3} onChange={(e) => set({ scores: { ...goal.scores, [f.key]: Number(e.target.value) } })} className="w-full accent-[var(--gold)]" />
                  </div>
                ))}
                {rec && rec !== goal.priority_group && (
                  <p className="rounded-xl bg-surface-2 p-3 text-sm">Suggestion: <strong>{PRIORITY_GROUPS.find((p) => p.key === rec)?.label}</strong>. <button type="button" className="text-gold-ink underline" onClick={() => set({ priority_group: rec })}>Use this</button> — you're always in charge.</p>
                )}
              </div>
            </details>
          </Card>

          {/* Accountability */}
          <Card>
            <SectionTitle action={<Link href="/faith?tab=circle" className="text-sm text-gold-ink hover:underline">Circle</Link>}>Accountability</SectionTitle>
            <SelectField label="Accountability partner" value={goal.partner_id ?? ""} onChange={(v) => set({ partner_id: v || null })}
              options={[{ value: "", label: "None yet" }, ...data.accountability_partners.map((p) => ({ value: p.id, label: p.name }))]} />
          </Card>

          {/* Faith */}
          <Card>
            <SectionTitle>Scripture & prayer</SectionTitle>
            {goal.scripture_text && <ScriptureQuote text={goal.scripture_text} reference={goal.scripture_ref} className="mb-4" />}
            <SelectField label="Associated scripture" value={findScripture(goal.scripture_ref ?? "") ? goal.scripture_ref! : ""}
              onChange={(v) => { const s = findScripture(v); set({ scripture_ref: s?.reference ?? null, scripture_text: s?.text ?? null }); }}
              options={[{ value: "", label: goal.scripture_ref && !findScripture(goal.scripture_ref) ? `Custom: ${goal.scripture_ref}` : "Choose a verse" }, ...PLANNER_SCRIPTURES.map((s) => ({ value: s.reference, label: `${s.reference} — ${s.text.slice(0, 40)}…` }))]} />
            <div className="mt-3 grid grid-cols-[8rem_1fr] gap-2">
              <AutoField label="Reference" value={goal.scripture_ref} onSave={(v) => set({ scripture_ref: v || null })} />
              <AutoField label="Verse" value={goal.scripture_text} onSave={(v) => set({ scripture_text: v || null })} />
            </div>
            <AutoField className="mt-3" multiline label="Personal prayer or affirmation" value={goal.prayer} onSave={(v) => set({ prayer: v || null })} />
            <div className="mt-4 border-t border-line pt-4">
              <p className="mb-2 text-sm font-medium">Prayers for this goal</p>
              <ul className="space-y-2 text-sm">
                {prayers.map((p) => (
                  <li key={p.id} className="flex items-start gap-2">
                    <Check size="sm" checked={p.answered} onChange={(v) => patch("prayers", p.id, { answered: v, answered_at: v ? new Date().toISOString() : null })} label={p.answered ? "Answered" : "Mark answered"} hideLabel />
                    <span className="flex-1">{p.title && <strong>{p.title}: </strong>}{p.body}</span>
                    <IconButton label="Delete prayer" onClick={() => remove("prayers", p.id)}><Trash2 size={12} /></IconButton>
                  </li>
                ))}
              </ul>
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (insert("prayers", { body: prayer.trim(), goal_id: goal.id })) setPrayer(""); }}>
                <input aria-label="New prayer for this goal" className="field !py-2" placeholder="Write a prayer…" value={prayer} onChange={(e) => setPrayer(e.target.value)} />
                <Button type="submit" size="sm" variant="soft">Add</Button>
              </form>
              {reflections.length > 0 && <p className="mt-3 text-xs text-muted">{reflections.length} linked {reflections.length === 1 ? "reflection" : "reflections"} · <Link href="/reflections" className="underline">view</Link></p>}
            </div>
          </Card>

          {/* Focus questions */}
          <Card>
            <SectionTitle>Choose your focus</SectionTitle>
            <div className="space-y-3">
              {FOCUS_QUESTIONS.map((q) => (
                <AutoField key={q.key} multiline rows={2} label={q.label} hint={q.hint} value={goal.focus_answers?.[q.key] ?? (q.key === "why" ? goal.why : "")}
                  onSave={(v) => set({ focus_answers: { ...goal.focus_answers, [q.key]: v } })} />
              ))}
            </div>
          </Card>

          <Button variant="danger" className="w-full" onClick={() => { if (confirm(`Delete "${goal.title}"? Its milestones and roadmap placements will be removed. Activities, prayers and reflections are kept.`)) { deleteGoal(goal.id); onDeleted(); } }}>
            <Trash2 size={16} /> Delete goal
          </Button>
        </div>
      </div>
      {editor.element}
    </div>
  );
}

function MilestoneRow({ m, goal, onAddActivity }: { m: Milestone; goal: Goal; onAddActivity: () => void }) {
  const { patch, remove } = useStore.getState();
  const allActs = useStore((s) => s.data.activities);
  const count = allActs.filter((a) => a.milestone_id === m.id && !a.parent_activity_id);
  const done = count.filter((a) => a.status === "done").length;
  return (
    <li className="rounded-2xl border border-line p-3">
      <div className="flex items-start gap-3">
        <Check checked={m.completed} onChange={(v) => patch("milestones", m.id, { completed: v, completed_at: v ? new Date().toISOString() : null })} label={`Milestone reached: ${m.title}`} hideLabel className="mt-2" />
        <div className="min-w-0 flex-1">
          <AutoField label="Milestone" hideLabel value={m.title} required onSave={(v) => patch("milestones", m.id, { title: v.trim() })} inputClassName={cx("!border-transparent !bg-transparent !px-1 hover:!border-line", m.completed && "line-through text-muted")} />
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <select aria-label={`Month for ${m.title}`} className="rounded-lg border border-line bg-surface px-2 py-1" value={m.month ?? ""} onChange={(e) => {
              const month = e.target.value ? Number(e.target.value) : null;
              patch("milestones", m.id, { month });
              const st = useStore.getState().data;
              if (month && !st.goal_months.some((gm) => gm.goal_id === goal.id && gm.month === month)) moveGoalToMonth(goal.id, null, month);
            }}>
              <option value="">No month</option>
              {MONTH_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
            </select>
            <input type="date" aria-label={`Due date for ${m.title}`} className="rounded-lg border border-line bg-surface px-2 py-1" value={m.due_date ?? ""} onChange={(e) => patch("milestones", m.id, { due_date: e.target.value || null })} />
            <span className="text-muted">{done}/{count.length} activities</span>
            <button type="button" className="text-gold-ink hover:underline" onClick={onAddActivity}>+ activity</button>
          </div>
        </div>
        <IconButton label={`Delete milestone ${m.title}`} onClick={() => remove("milestones", m.id)}><Trash2 size={14} /></IconButton>
      </div>
    </li>
  );
}
