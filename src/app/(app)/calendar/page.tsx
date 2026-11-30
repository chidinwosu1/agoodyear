"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, Flag, Plus, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { rescheduleActivity, toggleRecurring } from "@/lib/actions";
import { addDays, formatDate, monthGrid, startOfWeek } from "@/lib/dates";
import { agenda, itemId, type AgendaItem } from "@/lib/agenda";
import { useGoalsById, useToday, useTopCategory } from "@/lib/hooks";
import { MONTH_NAMES } from "@/content/planner";
import { ActivityRow, HabitRow, useActivityEditor } from "@/components/activities";
import { Badge, Button, Card, Check, cx, EmptyState, IconButton, PageHeader, SelectField, Tabs } from "@/components/ui";

type View = "month" | "week" | "day" | "list";

function CalendarInner() {
  const params = useSearchParams();
  const router = useRouter();
  const today = useToday();
  const year = useStore((s) => s.plan!.year);
  const data = useStore((s) => s.data);
  const editor = useActivityEditor();
  const view = (params.get("view") as View) || "month";
  const inYear = today.startsWith(String(year));
  const date = params.get("date") || (inYear ? today : `${year}-01-04`);
  const go = (v: View, d: string, extra = "") => router.replace(`/calendar?view=${v}&date=${d}${extra}`, { scroll: false });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }), useSensor(KeyboardSensor));

  function onEnd(e: DragEndEvent) {
    if (!e.over) return;
    const id = String(e.active.id);
    const a = data.activities.find((x) => x.id === id);
    if (a && a.scheduled_date !== String(e.over.id)) {
      rescheduleActivity(a, String(e.over.id));
      useStore.getState().toast(`Moved to ${formatDate(String(e.over.id), { weekday: "long", month: "short", day: "numeric" })}.`, "success");
    }
  }

  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const step = (dir: -1 | 1) => {
    if (view === "month") { const d = new Date(y, m - 1 + dir, 1); go(view, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`); }
    else go(view, addDays(date, view === "week" ? 7 * dir : dir));
  };
  const title = view === "month" ? `${MONTH_NAMES[m - 1]} ${y}` : view === "week" ? `Week of ${formatDate(startOfWeek(date), { month: "long", day: "numeric" })}` : view === "day" ? formatDate(date, { weekday: "long", month: "long", day: "numeric" }) : "All activities";

  return (
    <div>
      <PageHeader eyebrow="Execute" title="Calendar" subtitle="Schedule the actions, appointments, and accountability conversations. Drag an activity to a new day — or use its menu to reschedule."
        actions={<Button variant="primary" onClick={() => editor.open({ scheduled_date: view === "day" ? date : inYear ? today : date })}><Plus size={16} /> Schedule</Button>} />
      <Tabs label="Calendar view" value={view} onChange={(v) => go(v, date)} tabs={[{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "day", label: "Day" }, { value: "list", label: "List & filters" }]} />

      {view !== "list" && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="display text-3xl">{title}</h2>
          <div className="flex items-center gap-1">
            <IconButton label="Previous" onClick={() => step(-1)}><ChevronLeft size={18} /></IconButton>
            <Button size="sm" variant="ghost" onClick={() => go(view, today)}>Today</Button>
            <IconButton label="Next" onClick={() => step(1)}><ChevronRight size={18} /></IconButton>
          </div>
        </div>
      )}

      <DndContext sensors={sensors} onDragEnd={onEnd} accessibility={{ screenReaderInstructions: { draggable: "Press space to pick up an activity, arrow keys to move to another day, and space to drop. You can also use the activity's options menu to reschedule." } }}>
        {view === "month" && <MonthView year={y} month={m} today={today} onDay={(d) => go("day", d)} />}
        {view === "week" && <WeekView start={startOfWeek(date)} today={today} />}
      </DndContext>
      {view === "day" && <DayView date={date} onEdit={editor.edit} onAdd={() => editor.open({ scheduled_date: date })} />}
      {view === "list" && <ListView today={today} initialFilter={params.get("filter") ?? "upcoming"} onEdit={editor.edit} />}
      {view !== "list" && <UpcomingDeadlines today={today} />}
      {editor.element}
    </div>
  );
}

function ItemChip({ item, compact }: { item: AgendaItem; compact?: boolean }) {
  const goals = useGoalsById();
  const partners = useStore((s) => s.data.accountability_partners);
  const draggable = item.kind === "activity";
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: draggable ? item.activity.id : itemId(item), disabled: !draggable });
  const base = "flex w-full items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-left text-[0.7rem] leading-tight";
  if (item.kind === "activity") {
    const a = item.activity;
    return (
      <button type="button" ref={setNodeRef} {...listeners} {...attributes} aria-label={`${a.title}${a.status === "done" ? " (done)" : ""}. Drag to reschedule.`}
        style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 30, position: "relative" } : undefined}
        className={cx(base, "cursor-grab touch-none", a.status === "done" ? "bg-sage-soft text-sage line-through" : a.priority === "high" ? "bg-blush-soft text-rose-ink" : "bg-gold-soft text-gold-ink", isDragging && "opacity-70 shadow")}>
        {!compact && a.goal_id && <span className="sr-only">{goals.get(a.goal_id)?.title}</span>}{a.title}
      </button>
    );
  }
  if (item.kind === "habit") {
    const done = item.recurring.completions.includes(item.date);
    return <button type="button" onClick={() => toggleRecurring(item.recurring, item.date)} aria-pressed={done} aria-label={`${item.recurring.title} habit ${done ? "done" : "not done"}`} className={cx(base, done ? "text-sage" : "text-muted")}>{done ? "✓" : "○"} {item.recurring.title}</button>;
  }
  if (item.kind === "milestone") return <span className={cx(base, "font-medium text-ink")}><Flag size={10} className="shrink-0 text-gold" /> {item.milestone.title}</span>;
  if (item.kind === "checkin") return <span className={cx(base, "text-rose-ink")}><Users size={10} className="shrink-0" /> {partners.find((p) => p.id === item.checkin.partner_id)?.name ?? "Check-in"}</span>;
  return <span className={cx(base, "font-medium text-rose-ink")}>◆ {item.goal.title}</span>;
}

function DayCell({ date, inMonth, today, items, onDay }: { date: string; inMonth: boolean; today: string; items: AgendaItem[]; onDay: (d: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: date });
  const shown = items.slice(0, 4);
  return (
    <div ref={setNodeRef} className={cx("min-h-20 rounded-xl border p-1 sm:min-h-28", inMonth ? "border-line bg-surface" : "border-transparent bg-surface-2/40", isOver && "border-gold ring-2 ring-gold/30")}>
      <button type="button" onClick={() => onDay(date)} aria-label={`Open ${formatDate(date, { weekday: "long", month: "long", day: "numeric" })}, ${items.length} items`}
        className={cx("mb-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold", date === today ? "bg-ink text-bg" : inMonth ? "text-muted hover:bg-surface-2" : "text-muted/50")}>
        {Number(date.slice(8))}
      </button>
      <div className="hidden space-y-0.5 sm:block">
        {shown.map((i) => <ItemChip key={itemId(i)} item={i} compact />)}
        {items.length > shown.length && <button type="button" className="px-1.5 text-[0.65rem] text-muted hover:text-ink" onClick={() => onDay(date)}>+{items.length - shown.length} more</button>}
      </div>
      {items.length > 0 && <div className="flex flex-wrap gap-0.5 px-1 sm:hidden" aria-hidden>{items.slice(0, 4).map((i) => <span key={itemId(i)} className="h-1.5 w-1.5 rounded-full bg-gold" />)}</div>}
    </div>
  );
}

function MonthView({ year, month, today, onDay }: { year: number; month: number; today: string; onDay: (d: string) => void }) {
  const data = useStore((s) => s.data);
  const grid = monthGrid(year, month);
  const items = useMemo(() => agenda(data, grid[0], grid[41]), [data, grid]);
  const rows = grid[35].slice(5, 7) === String(month).padStart(2, "0") ? 6 : 5;
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs font-semibold tracking-wider text-muted">{["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => <span key={d} className="rounded-lg bg-surface-2 py-2">{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {grid.slice(0, rows * 7).map((d) => <DayCell key={d} date={d} inMonth={Number(d.slice(5, 7)) === month} today={today} items={items.filter((i) => i.date === d)} onDay={onDay} />)}
      </div>
    </div>
  );
}

function WeekColumn({ date, today, items }: { date: string; today: string; items: AgendaItem[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: date });
  return (
    <section ref={setNodeRef} aria-label={formatDate(date, { weekday: "long", month: "long", day: "numeric" })} className={cx("rounded-2xl border bg-surface p-2", isOver ? "border-gold ring-2 ring-gold/30" : "border-line", date === today && "border-gold/70")}>
      <p className={cx("mb-2 px-1 text-xs font-semibold", date === today ? "text-gold-ink" : "text-muted")}>{formatDate(date, { weekday: "short", day: "numeric" })}</p>
      <div className="space-y-1">
        {items.map((i) => <ItemChip key={itemId(i)} item={i} />)}
        {items.length === 0 && <p className="px-1 text-[0.7rem] text-muted/70">—</p>}
      </div>
    </section>
  );
}

function WeekView({ start, today }: { start: string; today: string }) {
  const data = useStore((s) => s.data);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const items = useMemo(() => agenda(data, days[0], days[6]), [data, days]);
  return <div className="grid gap-2 sm:grid-cols-7">{days.map((d) => <WeekColumn key={d} date={d} today={today} items={items.filter((i) => i.date === d)} />)}</div>;
}

function DayView({ date, onEdit, onAdd }: { date: string; onEdit: (a: never) => void; onAdd: () => void }) {
  const data = useStore((s) => s.data);
  const { patch } = useStore.getState();
  const items = useMemo(() => agenda(data, date, date, { includeInactive: true }), [data, date]);
  const goals = useGoalsById();
  return (
    <Card>
      {items.length === 0 ? <EmptyState title="Nothing planned" action={<Button onClick={onAdd}><Plus size={14} /> Add an activity</Button>}>A day with margin is a gift.</EmptyState> : (
        <ul className="space-y-1">
          {items.map((i) => {
            if (i.kind === "activity") return <ActivityRow key={itemId(i)} a={i.activity} showDate={false} onEdit={onEdit as never} />;
            if (i.kind === "habit") return <HabitRow key={itemId(i)} r={i.recurring} date={i.date} />;
            if (i.kind === "milestone") return (
              <li key={itemId(i)} className="flex items-center gap-3 rounded-2xl bg-gold-soft/40 px-2 py-2">
                <Check checked={i.milestone.completed} onChange={(v) => patch("milestones", i.milestone.id, { completed: v, completed_at: v ? new Date().toISOString() : null })} label={`Milestone: ${i.milestone.title}`} />
                <Link href={`/goals/${i.milestone.goal_id}`} className="ml-auto text-xs text-gold-ink">{goals.get(i.milestone.goal_id)?.title}</Link>
              </li>
            );
            if (i.kind === "checkin") return (
              <li key={itemId(i)} className="flex items-center gap-3 rounded-2xl bg-blush-soft/50 px-2 py-2">
                <Check checked={i.checkin.completed} onChange={(v) => patch("checkins", i.checkin.id, { completed: v })} label={`Accountability check-in with ${data.accountability_partners.find((p) => p.id === i.checkin.partner_id)?.name ?? "partner"}`} />
              </li>
            );
            return <li key={itemId(i)} className="rounded-2xl bg-blush-soft/50 px-3 py-2 text-sm">Target date: <Link href={`/goals/${i.goal.id}`} className="font-medium underline">{i.goal.title}</Link></li>;
          })}
        </ul>
      )}
    </Card>
  );
}

function ListView({ today, initialFilter, onEdit }: { today: string; initialFilter: string; onEdit: (a: never) => void }) {
  const data = useStore((s) => s.data);
  const topCat = useTopCategory();
  const [when, setWhen] = useState(initialFilter);
  const [goal, setGoal] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const tops = data.life_categories.filter((c) => !c.parent_id);
  const list = useMemo(() => {
    const goalsById = new Map(data.goals.map((g) => [g.id, g]));
    return data.activities
      .filter((a) => !a.parent_activity_id)
      .filter((a) => when === "all" || (when === "overdue" ? a.status === "todo" && !!a.scheduled_date && a.scheduled_date < today : when === "upcoming" ? a.status === "todo" && (!a.scheduled_date || a.scheduled_date >= today) : when === "unscheduled" ? !a.scheduled_date : true))
      .filter((a) => !goal || (goal === "standalone" ? !a.goal_id : a.goal_id === goal))
      .filter((a) => !cat || (a.goal_id && topCat(goalsById.get(a.goal_id)?.category_id)?.id === cat))
      .filter((a) => !status || a.status === status)
      .filter((a) => !from || (a.scheduled_date ?? "") >= from)
      .filter((a) => !to || (a.scheduled_date ?? "9") <= to)
      .sort((a, b) => (a.scheduled_date ?? "9999").localeCompare(b.scheduled_date ?? "9999"));
  }, [data.activities, data.goals, when, goal, cat, status, from, to, today, topCat]);

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SelectField label="Show" value={when} onChange={(v) => setWhen(v || "all")} options={[{ value: "upcoming", label: "Upcoming" }, { value: "overdue", label: "Ready when you are (past)" }, { value: "unscheduled", label: "Unscheduled" }, { value: "all", label: "All activities" }]} />
        <SelectField label="Goal" value={goal} onChange={setGoal} options={[{ value: "", label: "All goals" }, { value: "standalone", label: "Standalone" }, ...data.goals.map((g) => ({ value: g.id, label: g.title }))]} />
        <SelectField label="Life area" value={cat} onChange={setCat} options={[{ value: "", label: "All areas" }, ...tops.map((t) => ({ value: t.id, label: t.name }))]} />
        <SelectField label="Status" value={status} onChange={setStatus} options={[{ value: "", label: "Any status" }, { value: "todo", label: "To do" }, { value: "done", label: "Done" }, { value: "deferred", label: "Deferred" }, { value: "canceled", label: "Let go" }]} />
        <div><label htmlFor="from" className="mb-1.5 block text-sm font-medium">From</label><input id="from" type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label htmlFor="to" className="mb-1.5 block text-sm font-medium">To</label><input id="to" type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      {when === "overdue" && list.length > 0 && <p className="mb-3 rounded-2xl bg-blush-soft/60 p-3 text-sm">These didn't happen on their planned day — that's okay. Reschedule, defer, or let them go from each item's menu.</p>}
      <Card>
        <p className="mb-2 text-sm text-muted">{list.length} {list.length === 1 ? "activity" : "activities"}</p>
        {list.length === 0 ? <p className="text-sm text-muted">Nothing matches.</p> : <ul>{list.map((a) => <ActivityRow key={a.id} a={a} onEdit={onEdit as never} />)}</ul>}
      </Card>
    </div>
  );
}

function UpcomingDeadlines({ today }: { today: string }) {
  const data = useStore((s) => s.data);
  const items = useMemo(() => agenda(data, today, addDays(today, 30)).filter((i) => i.kind === "milestone" || i.kind === "deadline" || i.kind === "checkin"), [data, today]);
  if (!items.length) return null;
  return (
    <Card className="mt-6">
      <p className="eyebrow mb-2">Next 30 days · milestones, deadlines & check-ins</p>
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={itemId(i)} className="flex items-center justify-between gap-3 py-2 text-sm">
            <ItemChip item={i} />
            <Badge>{formatDate(i.date, { weekday: "short", month: "short", day: "numeric" })}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function CalendarPage() {
  return <Suspense><CalendarInner /></Suspense>;
}
