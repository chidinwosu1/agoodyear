"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronDown, ChevronRight, MoreHorizontal, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { deleteActivity, rescheduleActivity, toggleActivity, toggleRecurring } from "@/lib/actions";
import { addDays, formatDate } from "@/lib/dates";
import { useGoalsById, useToday } from "@/lib/hooks";
import type { Activity, ISODate, RecurringActivity } from "@/lib/types";
import { Badge, Button, Check, cx, IconButton, Modal, SelectField } from "./ui";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function ActivityRow({ a, showDate = true, showGoal = true, onEdit }: { a: Activity; showDate?: boolean; showGoal?: boolean; onEdit?: (a: Activity) => void }) {
  const goals = useGoalsById();
  const today = useToday();
  const allActs = useStore((s) => s.data.activities);
  const subs = useMemo(() => allActs.filter((x) => x.parent_activity_id === a.id), [allActs, a.id]);
  const patch = useStore((s) => s.patch);
  const insert = useStore((s) => s.insert);
  const [menu, setMenu] = useState(false);
  const [showSubs, setShowSubs] = useState(false);
  const [newSub, setNewSub] = useState("");
  const goal = a.goal_id ? goals.get(a.goal_id) : null;
  const waiting = a.status === "todo" && a.scheduled_date && a.scheduled_date < today;
  const muted = a.status === "canceled" || a.status === "deferred";

  return (
    <li className="group rounded-2xl px-2 py-1.5 hover:bg-surface-2/60">
      <div className="flex items-start gap-3">
        <Check checked={a.status === "done"} onChange={() => toggleActivity(a)} label={`Mark "${a.title}" ${a.status === "done" ? "not done" : "done"}`} hideLabel className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className={cx("leading-snug", a.status === "done" && "text-muted line-through decoration-gold/60", muted && "text-muted")}>{a.title}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            {showDate && a.scheduled_date && <span className={cx(waiting && "text-rose-ink")}>{formatDate(a.scheduled_date, { weekday: "short", month: "short", day: "numeric" })}{waiting && " · ready when you are"}</span>}
            {a.duration_minutes ? <span>{a.duration_minutes} min</span> : null}
            {showGoal && goal && <Link href={`/goals/${goal.id}`} className="text-gold-ink hover:underline">{goal.title}</Link>}
            {a.priority === "high" && <Badge tone="blush">High priority</Badge>}
            {a.status === "deferred" && <Badge>Deferred</Badge>}
            {a.status === "canceled" && <Badge>Let go</Badge>}
            {subs.length > 0 && (
              <button type="button" className="inline-flex items-center gap-0.5 hover:text-ink" onClick={() => setShowSubs((v) => !v)} aria-expanded={showSubs}>
                {showSubs ? <ChevronDown size={12} /> : <ChevronRight size={12} />} {subs.filter((s) => s.status === "done").length}/{subs.length} steps
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <IconButton label={`Options for ${a.title}`} onClick={() => setMenu((m) => !m)} aria-expanded={menu}><MoreHorizontal size={16} /></IconButton>
          {menu && (
            <div className="absolute right-0 z-20 mt-1 w-56 rounded-2xl border border-line bg-surface p-1.5 text-sm shadow-card" onMouseLeave={() => setMenu(false)}>
              {onEdit && <MenuItem onClick={() => { setMenu(false); onEdit(a); }}><Pencil size={14} /> Edit details</MenuItem>}
              <MenuItem onClick={() => { setMenu(false); setShowSubs(true); }}><Plus size={14} /> Add a step</MenuItem>
              <label className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-surface-2">
                <CalendarClock size={14} /> <span className="flex-1">Reschedule</span>
                <input type="date" aria-label={`New date for ${a.title}`} className="w-32 rounded-lg border border-line bg-surface px-1 text-xs" value={a.scheduled_date ?? ""} onChange={(e) => { rescheduleActivity(a, e.target.value || null); setMenu(false); }} />
              </label>
              {a.scheduled_date && <MenuItem onClick={() => { rescheduleActivity(a, addDays(a.scheduled_date!, 7)); setMenu(false); }}>Move to next week</MenuItem>}
              {a.status !== "deferred" ? <MenuItem onClick={() => { patch("activities", a.id, { status: "deferred" }); setMenu(false); }}>Defer for now</MenuItem> : <MenuItem onClick={() => { patch("activities", a.id, { status: "todo" }); setMenu(false); }}>Bring back</MenuItem>}
              {a.status !== "canceled" && <MenuItem onClick={() => { patch("activities", a.id, { status: "canceled" }); setMenu(false); }}>Let it go (cancel)</MenuItem>}
              <MenuItem danger onClick={() => { deleteActivity(a.id); setMenu(false); }}><Trash2 size={14} /> Delete</MenuItem>
            </div>
          )}
        </div>
      </div>
      {showSubs && (
        <ul className="ml-8 mt-1 space-y-1 border-l border-line pl-3">
          {subs.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-sm">
              <Check size="sm" checked={s.status === "done"} onChange={() => toggleActivity(s)} label={s.title} className={cx(s.status === "done" && "text-muted line-through")} />
              <button type="button" aria-label={`Delete step ${s.title}`} className="ml-auto text-muted opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => deleteActivity(s.id)}><Trash2 size={12} /></button>
            </li>
          ))}
          <li>
            <form onSubmit={(e) => { e.preventDefault(); if (!newSub.trim()) return; insert("activities", { title: newSub.trim(), parent_activity_id: a.id, goal_id: a.goal_id, milestone_id: a.milestone_id, scheduled_date: a.scheduled_date, sort_order: subs.length }); setNewSub(""); }}>
              <input aria-label="New step" className="w-full rounded-lg border border-transparent bg-transparent px-1 py-1 text-sm placeholder:text-muted focus:border-line focus:outline-none" placeholder="+ Add a step" value={newSub} onChange={(e) => setNewSub(e.target.value)} />
            </form>
          </li>
        </ul>
      )}
    </li>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cx("flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-surface-2", danger && "text-danger")}>
      {children}
    </button>
  );
}

export function HabitRow({ r, date }: { r: RecurringActivity; date: ISODate }) {
  const goals = useGoalsById();
  const goal = r.goal_id ? goals.get(r.goal_id) : null;
  const done = r.completions.includes(date);
  return (
    <li className="flex items-start gap-3 rounded-2xl px-2 py-1.5 hover:bg-surface-2/60">
      <Check checked={done} onChange={() => toggleRecurring(r, date)} label={`Mark "${r.title}" ${done ? "not done" : "done"} for ${date}`} hideLabel className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className={cx("leading-snug", done && "text-muted line-through decoration-gold/60")}>{r.title}</p>
        <p className="mt-0.5 flex flex-wrap gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1"><Repeat size={11} /> {describeRecurrence(r)}</span>
          {goal && <Link href={`/goals/${goal.id}`} className="text-gold-ink hover:underline">{goal.title}</Link>}
        </p>
      </div>
    </li>
  );
}

export function describeRecurrence(r: Pick<RecurringActivity, "frequency" | "weekdays">) {
  if (r.frequency === "daily") return "Every day";
  if (r.frequency === "monthly") return "Monthly";
  return r.weekdays.length ? `Weekly · ${r.weekdays.map((d) => WEEKDAYS[d]).join(", ")}` : "Weekly";
}

// ───────────── Editor ─────────────

export interface ActivityDraft {
  id?: string;
  title?: string;
  description?: string | null;
  goal_id?: string | null;
  milestone_id?: string | null;
  scheduled_date?: ISODate | null;
  due_date?: ISODate | null;
  duration_minutes?: number | null;
  priority?: Activity["priority"];
  is_priority?: boolean;
  notes?: string | null;
}

export function ActivityEditor({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: ActivityDraft | null }) {
  const goals = useStore((s) => s.data.goals);
  const milestones = useStore((s) => s.data.milestones);
  const { insert, patch } = useStore.getState();
  const today = useToday();
  const [d, setD] = useState<ActivityDraft>({});
  const [repeat, setRepeat] = useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setD({ priority: "medium", scheduled_date: today, ...initial });
      setRepeat("none");
      setWeekdays([]);
      setEndDate("");
      setError(null);
    }
  }, [open, initial, today]);

  const goalMilestones = useMemo(() => milestones.filter((m) => m.goal_id === d.goal_id).sort((a, b) => (a.month ?? 0) - (b.month ?? 0)), [milestones, d.goal_id]);
  const editing = Boolean(d.id);

  function save() {
    const title = (d.title ?? "").trim();
    if (!title) return setError("Give this activity a short title.");
    if (d.due_date && d.scheduled_date && d.due_date < d.scheduled_date) return setError("The due date is before the scheduled date.");
    const fields = {
      title,
      description: d.description || null,
      goal_id: d.goal_id || null,
      milestone_id: d.milestone_id || null,
      duration_minutes: d.duration_minutes ?? null,
    };
    if (!editing && repeat !== "none") {
      if (!d.scheduled_date) return setError("Choose a start date for this habit.");
      const ok = insert("recurring_activities", {
        ...fields,
        frequency: repeat,
        weekdays: repeat === "weekly" ? (weekdays.length ? weekdays : [new Date(d.scheduled_date + "T12:00").getDay()]) : [],
        start_date: d.scheduled_date,
        end_date: endDate || null,
      });
      if (ok) onClose();
      return;
    }
    const full = { ...fields, scheduled_date: d.scheduled_date || null, due_date: d.due_date || null, priority: d.priority ?? "medium", is_priority: !!d.is_priority, notes: d.notes || null };
    const ok = editing ? patch("activities", d.id!, full) : insert("activities", full);
    if (ok) onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit activity" : "Schedule an activity"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{editing ? "Save changes" : "Add activity"}</Button></>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="act-title" className="mb-1.5 block text-sm font-medium">What will you do?</label>
          <input id="act-title" autoFocus className="field" value={d.title ?? ""} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="e.g. Review income and expenses" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Connected goal" value={d.goal_id ?? ""} onChange={(v) => setD({ ...d, goal_id: v || null, milestone_id: null })}
            options={[{ value: "", label: "Standalone (no goal)" }, ...goals.filter((g) => g.status !== "deferred").map((g) => ({ value: g.id, label: g.title }))]} />
          <SelectField label="Milestone" value={d.milestone_id ?? ""} onChange={(v) => setD({ ...d, milestone_id: v || null })}
            options={[{ value: "", label: goalMilestones.length ? "None" : "No milestones yet" }, ...goalMilestones.map((m) => ({ value: m.id, label: m.title }))]} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="act-date" className="mb-1.5 block text-sm font-medium">{repeat === "none" ? "Scheduled date" : "Starts"}</label>
            <input id="act-date" type="date" className="field" value={d.scheduled_date ?? ""} onChange={(e) => setD({ ...d, scheduled_date: e.target.value || null })} />
          </div>
          {repeat === "none" ? (
            <div>
              <label htmlFor="act-due" className="mb-1.5 block text-sm font-medium">Due date</label>
              <input id="act-due" type="date" className="field" value={d.due_date ?? ""} onChange={(e) => setD({ ...d, due_date: e.target.value || null })} />
            </div>
          ) : (
            <div>
              <label htmlFor="act-end" className="mb-1.5 block text-sm font-medium">Ends (optional)</label>
              <input id="act-end" type="date" className="field" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          )}
          <div>
            <label htmlFor="act-dur" className="mb-1.5 block text-sm font-medium">Minutes</label>
            <input id="act-dur" type="number" min={0} max={1440} className="field" value={d.duration_minutes ?? ""} onChange={(e) => setD({ ...d, duration_minutes: e.target.value ? Number(e.target.value) : null })} />
          </div>
        </div>
        {!editing && (
          <div>
            <SelectField label="Repeat" value={repeat} onChange={(v) => setRepeat((v || "none") as typeof repeat)}
              options={[{ value: "none", label: "Does not repeat" }, { value: "daily", label: "Every day" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }]} />
            {repeat === "weekly" && (
              <fieldset className="mt-3">
                <legend className="mb-1.5 text-sm font-medium">On these days</legend>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((w, i) => (
                    <button key={w} type="button" aria-pressed={weekdays.includes(i)} onClick={() => setWeekdays(weekdays.includes(i) ? weekdays.filter((x) => x !== i) : [...weekdays, i].sort())}
                      className={cx("h-10 w-12 rounded-full border text-sm", weekdays.includes(i) ? "border-gold bg-gold-soft text-gold-ink" : "border-line text-muted")}>{w}</button>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        )}
        {repeat === "none" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Priority" value={d.priority ?? "medium"} onChange={(v) => setD({ ...d, priority: (v || "medium") as Activity["priority"] })}
              options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]} />
            <div className="flex items-end pb-2"><Check checked={!!d.is_priority} onChange={(v) => setD({ ...d, is_priority: v })} label="One of this week's priorities" /></div>
          </div>
        )}
        <div>
          <label htmlFor="act-desc" className="mb-1.5 block text-sm font-medium">Notes</label>
          <textarea id="act-desc" className="field" value={(repeat === "none" ? d.notes : d.description) ?? ""} onChange={(e) => setD(repeat === "none" ? { ...d, notes: e.target.value } : { ...d, description: e.target.value })} />
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </Modal>
  );
}

/** Hook to open the editor from anywhere on a page. */
export function useActivityEditor() {
  const [draft, setDraft] = useState<ActivityDraft | null>(null);
  const [open, setOpen] = useState(false);
  return {
    open: (d: ActivityDraft = {}) => { setDraft(d); setOpen(true); },
    edit: (a: Activity) => { setDraft({ ...a }); setOpen(true); },
    element: <ActivityEditor open={open} onClose={() => setOpen(false)} initial={draft} />,
  };
}
