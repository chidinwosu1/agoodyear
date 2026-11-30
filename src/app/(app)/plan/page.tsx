"use client";

import { InspirationQuote, PageInspiration } from "@/components/inspiration";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { AlertTriangle, ArrowRight, Link2, MoreHorizontal, Sparkles, Star } from "lucide-react";
import { useStore } from "@/lib/store";
import { deferGoalToNextYear, ensureMonthlyPlan, moveGoalToMonth, setPrimaryForMonth } from "@/lib/actions";
import { CAPACITY_POINTS, dependencyConflicts, monthWorkload } from "@/lib/planning";
import { goalProgress } from "@/lib/progress";
import { useFocusMonth } from "@/lib/hooks";
import { MONTH_NAMES } from "@/content/planner";
import type { Goal } from "@/lib/types";
import { MONTH_ACCENTS } from "@/components/app-shell";
import { Button, Card, cx, IconButton, LinkButton, PageHeader, ScriptureQuote } from "@/components/ui";

const UNASSIGNED = "unassigned";

export default function AnnualPlanPage() {
  const data = useStore((s) => s.data);
  const year = useStore((s) => s.plan?.year);
  const [dragging, setDragging] = useState<string | null>(null);
  const focusMonth = useFocusMonth();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const goalsById = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals]);
  const mapped = new Set(data.goal_months.map((gm) => gm.goal_id));
  const unassigned = data.goals.filter((g) => !mapped.has(g.id) && g.status !== "deferred" && g.status !== "completed")
    .sort((a, b) => ({ must: 0, important: 1, nice: 2, unsorted: 3, later: 4 })[a.priority_group] - ({ must: 0, important: 1, nice: 2, unsorted: 3, later: 4 })[b.priority_group]);
  const deferred = data.goals.filter((g) => g.status === "deferred");
  const conflicts = dependencyConflicts(data.goals, data.goal_months);

  function onEnd(e: DragEndEvent) {
    setDragging(null);
    if (!e.over) return;
    const [goalId, fromRaw] = String(e.active.id).split("@");
    const toRaw = String(e.over.id);
    const from = fromRaw === UNASSIGNED ? null : Number(fromRaw);
    const to = toRaw === UNASSIGNED ? null : Number(toRaw);
    moveGoalToMonth(goalId, from, to);
  }

  return (
    <div>
      <PageHeader eyebrow={`Plan · ${year}`} title="Your Annual Plan" subtitle="Assign each month a focus and connect it to goals from your wishlist. One primary outcome per month, with room for supporting goals. You don't need to fill every month."
        actions={<LinkButton href="/plan/build" variant="primary"><Sparkles size={16} /> Build My Good Year</LinkButton>} />

      {conflicts.length > 0 && (
        <Card className="mb-5 border-gold/50 bg-gold-soft/40 !p-4">
          <p className="flex items-center gap-2 font-medium"><Link2 size={16} /> Dependencies to consider</p>
          <ul className="mt-1 text-sm text-muted">
            {conflicts.map((c) => <li key={c.goalId + c.dependsOnId}>“{goalsById.get(c.goalId)?.title}” depends on “{goalsById.get(c.dependsOnId)?.title}”, which is planned later.</li>)}
          </ul>
        </Card>
      )}

      <DndContext sensors={sensors} onDragStart={(e) => setDragging(String(e.active.id))} onDragEnd={onEnd} onDragCancel={() => setDragging(null)}
        accessibility={{ screenReaderInstructions: { draggable: "To move a goal, press space to pick it up, use arrow keys to move over a month, and press space to drop. Or use the goal's options menu." } }}>
        <UnassignedTray goals={unassigned} />
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {MONTH_NAMES.map((name, i) => <MonthCard key={name} month={i + 1} current={i + 1 === focusMonth} goalsById={goalsById} />)}
        </ol>
        <DragOverlay>{dragging ? <div className="rounded-full border border-gold bg-surface px-3 py-1.5 text-sm shadow-card">{goalsById.get(dragging.split("@")[0])?.title}</div> : null}</DragOverlay>
      </DndContext>

      {deferred.length > 0 && (
        <Card className="mt-6">
          <p className="eyebrow mb-2">Saved for a future year</p>
          <ul className="flex flex-wrap gap-2">
            {deferred.map((g) => (
              <li key={g.id} className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm">
                <Link href={`/goals/${g.id}`} className="hover:underline">{g.title}</Link>
                <span className="text-xs text-muted">{g.deferred_to_year}</span>
                <button type="button" className="text-xs text-gold-ink underline" onClick={() => useStore.getState().patch("goals", g.id, { status: "not_started", deferred_to_year: null })}>Bring back</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <PageInspiration slot="plan" className="mt-8" />
    </div>
  );
}

function UnassignedTray({ goals }: { goals: Goal[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNASSIGNED });
  return (
    <section ref={setNodeRef} aria-labelledby="unassigned-h" className={cx("rounded-2xl border border-dashed p-4 transition", isOver ? "border-gold bg-gold-soft/30" : "border-line bg-surface-2/40")}>
      <h2 id="unassigned-h" className="eyebrow !text-[0.75rem]">Unassigned goals · {goals.length}</h2>
      <p className="mb-3 text-xs text-muted">Drag a goal onto a month, or use its menu. Drop a goal here to take it off the roadmap.</p>
      {goals.length === 0 ? <p className="text-sm text-muted">Every active goal has a home on your roadmap.</p> : (
        <ul className="flex flex-wrap gap-2">{goals.map((g) => <GoalChip key={g.id} goal={g} month={null} />)}</ul>
      )}
    </section>
  );
}

function MonthCard({ month, current, goalsById }: { month: number; current: boolean; goalsById: Map<string, Goal> }) {
  const data = useStore((s) => s.data);
  const { setNodeRef, isOver } = useDroppable({ id: String(month) });
  const mp = data.monthly_plans.find((m) => m.month === month);
  const gms = data.goal_months.filter((gm) => gm.month === month).sort((a, b) => (a.role === "primary" ? -1 : 1) - (b.role === "primary" ? -1 : 1) || a.sort_order - b.sort_order);
  const load = monthWorkload(month, data.goals, data.goal_months);
  const milestones = data.milestones.filter((m) => m.month === month);
  const [editingTheme, setEditingTheme] = useState(false);
  const meterColor = load.level === "overloaded" ? "bg-rose-ink" : load.level === "full" ? "bg-gold" : "bg-sage";

  function setTheme(fields: { theme_text?: string | null; theme_id?: string | null }) {
    const row = mp ?? ensureMonthlyPlan(month);
    if (row) useStore.getState().patch("monthly_plans", row.id, fields);
  }

  return (
    <li ref={setNodeRef} aria-label={MONTH_NAMES[month - 1]} style={{ borderTop: `5px solid var(${MONTH_ACCENTS[(month - 1) % MONTH_ACCENTS.length]})` }} className={cx("flex min-w-0 flex-col rounded-2xl border bg-surface p-4 shadow-card transition", isOver ? "border-gold ring-2 ring-gold/30" : current ? "border-gold/70" : "border-line")}>
      <div className="flex items-center justify-between">
        <h2 className="eyebrow !text-[0.75rem] !text-ink">{MONTH_NAMES[month - 1]}{current && <span className="ml-2 text-gold-ink">· Now</span>}</h2>
        <Link href={`/plan/${month}`} className="inline-flex items-center gap-1 text-xs text-gold-ink hover:underline">Open <ArrowRight size={12} /></Link>
      </div>
      {editingTheme ? (
        <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); setEditingTheme(false); }}>
          <input autoFocus aria-label={`${MONTH_NAMES[month - 1]} theme`} className="field !py-1.5" defaultValue={mp?.theme_text ?? ""} onBlur={(e) => { setTheme({ theme_text: e.target.value.trim() || null }); setEditingTheme(false); }} placeholder="e.g. Foundation" />
          <select aria-label="Link to a theme" className="field !py-1.5 text-sm" value={mp?.theme_id ?? ""} onChange={(e) => setTheme({ theme_id: e.target.value || null })}>
            <option value="">No linked theme</option>
            {data.themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </form>
      ) : (
        <button type="button" onClick={() => setEditingTheme(true)} className="mt-1 text-left">
          <span className={cx("display block text-2xl leading-tight", !(mp?.theme_text || mp?.theme_id) && "text-muted")}>{mp?.theme_text || data.themes.find((t) => t.id === mp?.theme_id)?.name || "Add a theme"}</span>
          {mp?.theme_text && mp.theme_id && <span className="text-xs text-muted">{data.themes.find((t) => t.id === mp.theme_id)?.name}</span>}
        </button>
      )}

      <div className="mt-3" title={`${load.points} of ${CAPACITY_POINTS} effort points planned`}>
        <div className="flex justify-between text-[0.68rem] text-muted"><span>Planned workload</span><span>{load.level === "open" ? "Open" : load.level === "balanced" ? "Balanced" : load.level === "full" ? "Full" : "Heavy"}</span></div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" role="meter" aria-label={`${MONTH_NAMES[month - 1]} workload`} aria-valuemin={0} aria-valuemax={CAPACITY_POINTS} aria-valuenow={Math.min(load.points, CAPACITY_POINTS)} aria-valuetext={`${load.points} effort points`}>
          <div className={cx("h-full rounded-full", meterColor)} style={{ width: `${Math.min(100, (load.points / CAPACITY_POINTS) * 100)}%` }} />
        </div>
      </div>
      {load.warning && <p className="mt-2 flex gap-1.5 rounded-xl bg-blush-soft px-2.5 py-1.5 text-xs text-rose-ink"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {load.warning}</p>}

      <ul className="mt-3 flex min-h-12 flex-1 flex-col gap-1.5">
        {gms.length === 0 && <li className="rounded-2xl border border-dashed border-line p-3 text-center text-xs text-muted">Drop a goal here</li>}
        {gms.map((gm) => goalsById.get(gm.goal_id) && <GoalChip key={gm.id} goal={goalsById.get(gm.goal_id)!} month={month} primary={gm.role === "primary"} />)}
      </ul>
      {milestones.length > 0 && <p className="mt-2 text-xs text-muted">{milestones.filter((m) => m.completed).length}/{milestones.length} milestones · {milestones.slice(0, 2).map((m) => m.title).join(", ")}{milestones.length > 2 ? "…" : ""}</p>}
    </li>
  );
}

function GoalChip({ goal, month, primary }: { goal: Goal; month: number | null; primary?: boolean }) {
  const data = useStore((s) => s.data);
  const id = `${goal.id}@${month ?? UNASSIGNED}`;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id });
  const [menu, setMenu] = useState(false);
  const p = goalProgress(goal, data.milestones);
  const inMonths = data.goal_months.filter((gm) => gm.goal_id === goal.id).map((gm) => gm.month);
  const needs = (goal.depends_on ?? []).map((d) => data.goals.find((g) => g.id === d)?.title).filter(Boolean);

  return (
    <li className={cx("relative", month === null && "list-none")} style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 20 } : undefined}>
      <div className={cx("flex items-center gap-1 rounded-2xl border px-2 py-1.5 text-sm", primary ? "border-gold bg-gold-soft/60" : "border-line bg-surface", isDragging && "opacity-50")}>
        <button type="button" ref={setNodeRef} {...listeners} {...attributes} aria-label={`Drag ${goal.title}${month ? ` from ${MONTH_NAMES[month - 1]}` : ""}`} className="flex min-w-0 flex-1 cursor-grab touch-none items-center gap-1.5 text-left">
          {primary && <Star size={13} className="shrink-0 fill-gold text-gold" aria-label="Primary goal" />}
          <span className="truncate">{goal.title}</span>
          {goal.effort === "high" && <span className="shrink-0 text-[0.65rem] text-rose-ink">●</span>}
          {needs.length > 0 && <Link2 size={12} className="shrink-0 text-muted" aria-label={`Depends on ${needs.join(", ")}`} />}
          <span className="ml-auto shrink-0 text-[0.68rem] tabular-nums text-muted">{p}%</span>
        </button>
        <IconButton label={`Options for ${goal.title}`} className="!h-7 !w-7" onClick={() => setMenu((m) => !m)} aria-expanded={menu}><MoreHorizontal size={14} /></IconButton>
      </div>
      {menu && (
        <div className="absolute right-0 z-30 mt-1 w-64 rounded-2xl border border-line bg-surface p-2 text-sm shadow-card">
          <label className="block px-2 py-1">
            <span className="text-xs text-muted">{month ? "Move to" : "Add to"}</span>
            <select className="field mt-1 !py-1.5" value="" onChange={(e) => { if (e.target.value) { moveGoalToMonth(goal.id, month, e.target.value === UNASSIGNED ? null : Number(e.target.value)); setMenu(false); } }}>
              <option value="">Choose…</option>
              {MONTH_NAMES.map((m, i) => !inMonths.includes(i + 1) && <option key={m} value={i + 1}>{m}</option>)}
              {month && <option value={UNASSIGNED}>Unassigned</option>}
            </select>
          </label>
          {month && (
            <label className="block px-2 py-1">
              <span className="text-xs text-muted">Also continue in</span>
              <select className="field mt-1 !py-1.5" value="" onChange={(e) => { if (e.target.value) { moveGoalToMonth(goal.id, null, Number(e.target.value)); setMenu(false); } }}>
                <option value="">Choose…</option>
                {MONTH_NAMES.map((m, i) => !inMonths.includes(i + 1) && <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </label>
          )}
          {month && !primary && <Button size="sm" variant="ghost" className="w-full !justify-start" onClick={() => { setPrimaryForMonth(month, goal.id); setMenu(false); }}><Star size={14} /> Make primary for {MONTH_NAMES[month - 1]}</Button>}
          <Link href={`/goals/${goal.id}`} className="block rounded-xl px-3 py-2 hover:bg-surface-2">Open goal & milestones</Link>
          {needs.length > 0 && <p className="px-3 py-1 text-xs text-muted">Depends on: {needs.join(", ")}</p>}
          <Button size="sm" variant="ghost" className="w-full !justify-start" onClick={() => { deferGoalToNextYear(goal.id); setMenu(false); }}>Save for next year</Button>
        </div>
      )}
      {!primary && month && <span className="sr-only">Supporting goal</span>}
    </li>
  );
}
