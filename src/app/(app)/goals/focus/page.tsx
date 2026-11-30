"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical, Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { priorityScore, recommendedGroup, rerank, SCORE_FACTORS } from "@/lib/planning";
import { FOCUS_QUESTIONS, PRIORITY_GROUPS } from "@/content/planner";
import type { Goal, PriorityGroup } from "@/lib/types";
import { GoalsNav } from "@/components/goal-bits";
import { AutoField, Badge, Button, Card, cx, EmptyState, IconButton, LinkButton, PageHeader, ScriptureQuote } from "@/components/ui";

type Col = PriorityGroup;
const COLS: { key: Col; label: string; hint: string }[] = [{ key: "unsorted", label: "To sort", hint: "New and unprioritized goals" }, ...PRIORITY_GROUPS];

export default function FocusPage() {
  const goals = useStore((s) => s.data.goals);
  const patch = useStore((s) => s.patch);
  const active = useMemo(() => goals.filter((g) => g.status !== "completed"), [goals]);
  const fromStore = useMemo(() => {
    const cols = Object.fromEntries(COLS.map((c) => [c.key, [] as string[]])) as Record<Col, string[]>;
    [...active].sort((a, b) => a.priority_rank - b.priority_rank).forEach((g) => cols[g.priority_group].push(g.id));
    return cols;
  }, [active]);
  const [cols, setCols] = useState(fromStore);
  const [dragging, setDragging] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { if (!dragging) setCols(fromStore); }, [fromStore, dragging]);

  const byId = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const colOf = (id: string): Col | undefined => (COLS.find((c) => c.key === id)?.key as Col | undefined) ?? (Object.keys(cols) as Col[]).find((k) => cols[k].includes(id));

  function commit(next: Record<Col, string[]>, touched: Col[]) {
    for (const c of new Set(touched)) for (const u of rerank(goals, c, next[c])) patch("goals", u.id, { priority_group: u.priority_group, priority_rank: u.priority_rank });
  }

  function onStart(e: DragStartEvent) { setDragging(String(e.active.id)); }
  function onOver(e: DragOverEvent) {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    if (!o) return;
    const from = colOf(a), to = colOf(o);
    if (!from || !to || from === to) return;
    setCols((prev) => {
      const fromList = prev[from].filter((x) => x !== a);
      const toList = [...prev[to]];
      const idx = toList.indexOf(o);
      toList.splice(idx >= 0 ? idx : toList.length, 0, a);
      return { ...prev, [from]: fromList, [to]: toList };
    });
  }
  function onEnd(e: DragEndEvent) {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    setDragging(null);
    if (!o) return setCols(fromStore);
    const c = colOf(a)!;
    let next = cols;
    const oc = colOf(o);
    if (oc === c && o !== a && cols[c].includes(o)) next = { ...cols, [c]: arrayMove(cols[c], cols[c].indexOf(a), cols[c].indexOf(o)) };
    const original = byId.get(a)!.priority_group;
    commit(next, [c, original]);
  }

  function moveTo(id: string, to: Col) {
    const from = colOf(id)!;
    const next = { ...cols, [from]: cols[from].filter((x) => x !== id), [to]: [...cols[to].filter((x) => x !== id), id] };
    commit(next, [from, to]);
  }
  function nudge(id: string, dir: -1 | 1) {
    const c = colOf(id)!;
    const i = cols[c].indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= cols[c].length) return;
    commit({ ...cols, [c]: arrayMove(cols[c], i, j) }, [c]);
  }

  const sel = selected ? byId.get(selected) : null;

  return (
    <div>
      <PageHeader eyebrow="Prioritize" title="Choose Your Focus" subtitle="What matters now? What can wait? What aligns with your season? Drag goals between groups — or use the move menu on each card." />
      <GoalsNav />
      {active.length === 0 ? (
        <EmptyState title="Nothing to prioritize yet" action={<LinkButton href="/wishlist" variant="primary">Go to wishlist</LinkButton>}>Convert a few dreams into goals, then come back to choose your focus.</EmptyState>
      ) : (
        <div className="grid gap-6 2xl:grid-cols-[1fr_22rem]">
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onStart} onDragOver={onOver} onDragEnd={onEnd} onDragCancel={() => { setDragging(null); setCols(fromStore); }}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
              {COLS.filter((c) => c.key !== "unsorted" || cols.unsorted.length > 0).map((c) => (
                <Column key={c.key} col={c} ids={cols[c.key]} byId={byId} onSelect={setSelected} selected={selected} onMove={moveTo} onNudge={nudge} />
              ))}
            </div>
            <DragOverlay>{dragging && byId.get(dragging) ? <div className="rounded-2xl border border-gold bg-surface p-3 shadow-card">{byId.get(dragging)!.title}</div> : null}</DragOverlay>
          </DndContext>

          <aside className="grid gap-4 md:grid-cols-2 2xl:block 2xl:space-y-4" aria-live="polite">
            {sel ? <FocusPanel goal={sel} /> : (
              <Card className="bg-blush-soft/40">
                <p className="eyebrow mb-2">Reflect before you rank</p>
                <ul className="space-y-1.5 text-sm">{FOCUS_QUESTIONS.map((q) => <li key={q.key}>• {q.label}</li>)}</ul>
                <p className="mt-3 text-sm text-muted">Select a goal to answer these questions and see an optional priority score.</p>
              </Card>
            )}
            <ScriptureQuote text="In all thy ways acknowledge him, and he shall direct thy paths." reference="Proverbs 3:6" />
          </aside>
        </div>
      )}
    </div>
  );
}

function Column({ col, ids, byId, onSelect, selected, onMove, onNudge }: { col: { key: Col; label: string; hint: string }; ids: string[]; byId: Map<string, Goal>; onSelect: (id: string) => void; selected: string | null; onMove: (id: string, to: Col) => void; onNudge: (id: string, d: -1 | 1) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return (
    <section aria-labelledby={`col-${col.key}`} className={cx("flex min-h-48 flex-col rounded-2xl border bg-surface p-4 transition", isOver ? "border-gold" : "border-line", col.key === "must" && "bg-gold-soft/30")}>
      <h2 id={`col-${col.key}`} className="eyebrow !text-[0.75rem]">{col.label} <span className="text-muted">· {ids.length}</span></h2>
      <p className="mb-3 text-xs text-muted">{col.hint}</p>
      <SortableContext id={col.key} items={ids} strategy={verticalListSortingStrategy}>
        <ol ref={setNodeRef} className="flex flex-1 flex-col gap-2">
          {ids.map((id, i) => byId.get(id) && <FocusCard key={id} goal={byId.get(id)!} index={i} count={ids.length} col={col.key} onSelect={onSelect} selected={selected === id} onMove={onMove} onNudge={onNudge} />)}
          {ids.length === 0 && <li className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line p-4 text-center text-xs text-muted">Drop goals here</li>}
        </ol>
      </SortableContext>
    </section>
  );
}

function FocusCard({ goal, index, count, col, onSelect, selected, onMove, onNudge }: { goal: Goal; index: number; count: number; col: Col; onSelect: (id: string) => void; selected: boolean; onMove: (id: string, to: Col) => void; onNudge: (id: string, d: -1 | 1) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: goal.id });
  const score = priorityScore(goal.scores ?? {});
  const rec = recommendedGroup(goal.scores ?? {});
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className={cx("rounded-2xl border bg-surface p-2.5 shadow-sm", selected ? "border-gold" : "border-line")}>
      <div className="flex items-start gap-1">
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Drag ${goal.title}`} className="flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-muted"><GripVertical size={16} /></button>
        <button type="button" onClick={() => onSelect(goal.id)} className="min-w-0 flex-1 text-left">
          <span className="text-xs text-muted">{col !== "unsorted" ? `#${index + 1} ` : ""}</span>
          <span className="font-medium leading-snug">{goal.title}</span>
          <span className="mt-1 flex flex-wrap gap-1">
            {score != null && <Badge>Score {score}</Badge>}
            {rec && rec !== col && <Badge tone="gold">Suggests: {PRIORITY_GROUPS.find((p) => p.key === rec)?.label}</Badge>}
            {goal.effort === "high" && <Badge tone="blush">High effort</Badge>}
          </span>
        </button>
      </div>
      <div className="mt-2 flex items-center gap-1 border-t border-line pt-2">
        <select aria-label={`Move ${goal.title} to`} className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1 text-xs" value={col} onChange={(e) => onMove(goal.id, e.target.value as Col)}>
          {COLS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <IconButton label={`Move ${goal.title} up`} disabled={index === 0} onClick={() => onNudge(goal.id, -1)} className="disabled:opacity-30"><ChevronUp size={14} /></IconButton>
        <IconButton label={`Move ${goal.title} down`} disabled={index === count - 1} onClick={() => onNudge(goal.id, 1)} className="disabled:opacity-30"><ChevronDown size={14} /></IconButton>
      </div>
    </li>
  );
}

function FocusPanel({ goal }: { goal: Goal }) {
  const patch = useStore((s) => s.patch);
  const set = (f: Partial<Goal>) => patch("goals", goal.id, f);
  const score = priorityScore(goal.scores ?? {});
  const rec = recommendedGroup(goal.scores ?? {});
  return (
    <Card>
      <p className="eyebrow">Focus questions</p>
      <Link href={`/goals/${goal.id}`} className="display mt-1 block text-2xl hover:text-gold-ink">{goal.title}</Link>
      <div className="mt-4 space-y-3">
        {FOCUS_QUESTIONS.map((q) => (
          <AutoField key={`${goal.id}-${q.key}`} multiline rows={2} label={q.label} hint={q.hint} value={goal.focus_answers?.[q.key] ?? ""} onSave={(v) => set({ focus_answers: { ...goal.focus_answers, [q.key]: v } })} />
        ))}
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <p className="eyebrow mb-2">Optional priority score {score != null && `· ${score}/5`}</p>
        {SCORE_FACTORS.map((f) => (
          <div key={f.key} className="mb-2">
            <label htmlFor={`fs-${goal.id}-${f.key}`} className="flex justify-between text-sm"><span>{f.label}</span><span className="text-muted">{goal.scores?.[f.key] ?? "–"}/5</span></label>
            <input id={`fs-${goal.id}-${f.key}`} type="range" min={1} max={5} value={goal.scores?.[f.key] ?? 3} onChange={(e) => set({ scores: { ...goal.scores, [f.key]: Number(e.target.value) } })} className="w-full accent-[var(--gold)]" />
          </div>
        ))}
        {rec && (
          <div className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">
            <p><Wand2 size={14} className="mr-1 inline" /> Suggested group: <strong>{PRIORITY_GROUPS.find((p) => p.key === rec)?.label}</strong></p>
            {rec !== goal.priority_group ? <Button size="sm" variant="soft" className="mt-2" onClick={() => set({ priority_group: rec, priority_rank: 999 })}>Move it there</Button> : <p className="mt-1 text-muted">It's already there.</p>}
            <p className="mt-2 text-xs text-muted">This is only a suggestion. The final ranking is always yours.</p>
          </div>
        )}
      </div>
    </Card>
  );
}
