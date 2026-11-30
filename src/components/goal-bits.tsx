"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { goalProgress } from "@/lib/progress";
import { STATUS_LABELS, MONTH_SHORT } from "@/content/planner";
import { useCategoryName } from "@/lib/hooks";
import type { Goal } from "@/lib/types";
import { useCategoryOptions } from "./quick-wish";
import { Badge, Button, cx, Modal, ProgressBar, SelectField } from "./ui";

export function GoalsNav() {
  const path = usePathname();
  const tabs = [
    { href: "/goals", label: "My Goals" },
    { href: "/goals/focus", label: "Choose Your Focus" },
    { href: "/goals/themes", label: "Themes" },
  ];
  return (
    <nav aria-label="Goals sections" className="mb-6 flex gap-1 overflow-x-auto">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}
          className={cx("shrink-0 rounded-full px-4 py-2 text-sm font-medium min-h-10", path === t.href ? "bg-ink text-bg" : "border border-line bg-surface text-muted hover:text-ink")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export const statusTone = (s: Goal["status"]) => (s === "completed" ? "sage" : s === "in_progress" ? "gold" : s === "deferred" || s === "on_hold" ? "neutral" : "blush") as "sage" | "gold" | "neutral" | "blush";

export function GoalCard({ goal, compact }: { goal: Goal; compact?: boolean }) {
  const data = useStore((s) => s.data);
  const catName = useCategoryName();
  const themes = useMemo(() => data.goal_themes.filter((gt) => gt.goal_id === goal.id).map((gt) => data.themes.find((t) => t.id === gt.theme_id)).filter(Boolean), [data.goal_themes, data.themes, goal.id]);
  const months = data.goal_months.filter((gm) => gm.goal_id === goal.id).map((gm) => gm.month).sort((a, b) => a - b);
  const p = goalProgress(goal, data.milestones);
  return (
    <Link href={`/goals/${goal.id}`} className="block rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:border-gold sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="display text-2xl leading-tight">{goal.title}</p>
          {!compact && catName(goal.category_id) && <p className="mt-0.5 text-xs text-muted">{catName(goal.category_id)}</p>}
        </div>
        <Badge tone={statusTone(goal.status)}>{STATUS_LABELS[goal.status]}</Badge>
      </div>
      {!compact && themes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">{themes.map((t) => <Badge key={t!.id} tone="gold">{t!.name}</Badge>)}</div>
      )}
      <div className="mt-3 flex items-center gap-3">
        <ProgressBar value={p} label={`${goal.title} progress`} />
        <span className="w-10 text-right text-sm tabular-nums">{p}%</span>
      </div>
      {!compact && (
        <p className="mt-2 text-xs text-muted">
          {months.length ? months.map((m) => MONTH_SHORT[m - 1]).join(" · ") : "Not on the roadmap yet"}
          {goal.status === "deferred" && goal.deferred_to_year ? ` · saved for ${goal.deferred_to_year}` : ""}
        </p>
      )}
    </Link>
  );
}

export function NewGoalModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insert = useStore((s) => s.insert);
  const options = useCategoryOptions();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState("");
  const [type, setType] = useState<Goal["progress_type"]>("milestone");
  useEffect(() => { if (open) { setTitle(""); setCat(""); setType("milestone"); } }, [open]);
  function save() {
    const g = insert("goals", { title: title.trim(), category_id: cat || null, progress_type: type });
    if (g) { onClose(); router.push(`/goals/${g.id}`); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Create a goal" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Create goal</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div>
          <label htmlFor="ng-title" className="mb-1.5 block text-sm font-medium">Goal</label>
          <input id="ng-title" className="field" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Save $10,000" />
        </div>
        <SelectField label="Area of life" value={cat} onChange={setCat} options={[{ value: "", label: "Choose later" }, ...options]} />
        <SelectField label="How will you measure progress?" value={type} onChange={(v) => setType((v || "milestone") as Goal["progress_type"])}
          options={[
            { value: "milestone", label: "By milestones I complete" },
            { value: "measurable", label: "By a number (e.g. dollars saved, books read)" },
            { value: "qualitative", label: "By my own reflection (e.g. a stronger relationship with God)" },
          ]} />
      </form>
    </Modal>
  );
}
