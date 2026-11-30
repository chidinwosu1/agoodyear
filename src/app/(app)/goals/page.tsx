"use client";

import { Suspense, useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { useTopCategory } from "@/lib/hooks";
import { yearSummary } from "@/lib/progress";
import { STATUS_LABELS, PRIORITY_GROUPS } from "@/content/planner";
import { GoalCard, GoalsNav, NewGoalModal } from "@/components/goal-bits";
import { Badge, Button, EmptyState, LinkButton, PageHeader, SelectField } from "@/components/ui";

function GoalsList() {
  const goals = useStore((s) => s.data.goals);
  const data = useStore((s) => s.data);
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (params.get("new") === "1") setOpen(true); }, [params]);
  const topCat = useTopCategory();
  const tops = useMemo(() => data.life_categories.filter((c) => !c.parent_id), [data.life_categories]);
  const [status, setStatus] = useState("");
  const [cat, setCat] = useState("");
  const [theme, setTheme] = useState("");
  const [priority, setPriority] = useState("");

  const filtered = useMemo(() => {
    const order = { must: 0, important: 1, nice: 2, unsorted: 3, later: 4 } as const;
    return goals
      .filter((g) => !status || g.status === status)
      .filter((g) => !cat || topCat(g.category_id)?.id === cat)
      .filter((g) => !theme || data.goal_themes.some((gt) => gt.goal_id === g.id && gt.theme_id === theme))
      .filter((g) => !priority || g.priority_group === priority)
      .sort((a, b) => order[a.priority_group] - order[b.priority_group] || a.priority_rank - b.priority_rank || a.title.localeCompare(b.title));
  }, [goals, status, cat, theme, priority, topCat, data.goal_themes]);
  const s = yearSummary(data);

  return (
    <div>
      <PageHeader eyebrow="Organize" title="My Goals" subtitle="Turn dreams into goals with a clear why, a desired outcome, and a way to measure progress."
        actions={<><Button variant="primary" onClick={() => setOpen(true)}><Plus size={16} /> New goal</Button><LinkButton href="/wishlist">From wishlist</LinkButton></>} />
      <GoalsNav />

      <div className="mb-5 flex flex-wrap gap-2">
        <Badge tone="gold">{s.total} goals</Badge><Badge tone="sage">{s.completed} completed</Badge><Badge>{s.inProgress} in progress</Badge><Badge>{s.deferred} deferred</Badge>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField label="Status" value={status} onChange={setStatus} options={[{ value: "", label: "All statuses" }, ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))]} />
        <SelectField label="Life area" value={cat} onChange={setCat} options={[{ value: "", label: "All areas" }, ...tops.map((t) => ({ value: t.id, label: t.name }))]} />
        <SelectField label="Theme" value={theme} onChange={setTheme} options={[{ value: "", label: "All themes" }, ...data.themes.map((t) => ({ value: t.id, label: t.name }))]} />
        <SelectField label="Priority" value={priority} onChange={setPriority} options={[{ value: "", label: "All priorities" }, ...PRIORITY_GROUPS.map((p) => ({ value: p.key, label: p.label })), { value: "unsorted", label: "Not yet prioritized" }]} />
      </div>

      {goals.length === 0 ? (
        <EmptyState title="No goals yet" action={<><Button variant="primary" onClick={() => setOpen(true)}>Create a goal</Button><LinkButton href="/wishlist">Convert a dream</LinkButton></>}>
          Start from your wishlist — any dream can become a goal in one tap, carrying its details with it.
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState title="Nothing matches these filters" />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">{filtered.map((g) => <li key={g.id}><GoalCard goal={g} /></li>)}</ul>
      )}
      <NewGoalModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

export default function GoalsPage() {
  return <Suspense><GoalsList /></Suspense>;
}
