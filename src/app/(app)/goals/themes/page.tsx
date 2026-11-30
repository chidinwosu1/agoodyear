"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { deleteTheme, setGoalThemes } from "@/lib/actions";
import { suggestThemes } from "@/lib/planning";
import { progressBy } from "@/lib/progress";
import { EXAMPLE_THEMES } from "@/content/planner";
import { GoalsNav } from "@/components/goal-bits";
import { AutoField, Badge, Button, Card, cx, EmptyState, IconButton, PageHeader, ProgressBar } from "@/components/ui";

const SWATCHES = ["#B8924A", "#C98B8B", "#7C9A7E", "#6F7FA8", "#A07CA8", "#8FA9B8", "#C4A77D", "#D9A5A0"];

export default function ThemesPage() {
  const data = useStore((s) => s.data);
  const { insert, patch } = useStore.getState();
  const [name, setName] = useState("");
  const suggestions = useMemo(() => suggestThemes([...data.wishlist_items, ...data.goals.map((g) => ({ title: g.title, notes: g.description }))], data.themes.map((t) => t.name)), [data.wishlist_items, data.goals, data.themes]);
  const progress = useMemo(() => progressBy(data.goals, data.milestones, (g) => data.goal_themes.filter((gt) => gt.goal_id === g.id).map((gt) => gt.theme_id)), [data]);

  function create(n: string, autoGoals?: string[]) {
    const t = insert("themes", { name: n.trim(), color: SWATCHES[data.themes.length % SWATCHES.length], sort_order: data.themes.length });
    if (t && autoGoals) {
      const st = useStore.getState().data;
      const goalIds = st.goals.filter((g) => autoGoals.includes(g.title)).map((g) => g.id);
      useStore.getState().insertMany("goal_themes", goalIds.map((goal_id) => ({ goal_id, theme_id: t.id })));
    }
    return t;
  }

  return (
    <div>
      <PageHeader eyebrow="Organize" title="Themes" subtitle="Categories are areas of life. Themes are the intentional focus or transformation you're seeking — and one goal can serve several themes." />
      <GoalsNav />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          {data.themes.length === 0 && <EmptyState title="No themes yet">Create one below, or start from a suggestion.</EmptyState>}
          {[...data.themes].sort((a, b) => a.sort_order - b.sort_order).map((t) => {
            const goalIds = data.goal_themes.filter((gt) => gt.theme_id === t.id).map((gt) => gt.goal_id);
            const p = progress.get(t.id);
            return (
              <Card key={t.id} className="!p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-3 h-3 w-3 shrink-0 rounded-full" style={{ background: t.color ?? "var(--gold)" }} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <AutoField label="Theme name" hideLabel value={t.name} required onSave={(v) => patch("themes", t.id, { name: v.trim() })} inputClassName="!border-transparent !bg-transparent !px-1 display !text-2xl hover:!border-line" />
                    <AutoField label="Description" hideLabel value={t.description} placeholder="What transformation are you hoping for?" onSave={(v) => patch("themes", t.id, { description: v || null })} inputClassName="!border-transparent !bg-transparent !px-1 !py-1 text-sm hover:!border-line" />
                  </div>
                  <div className="flex gap-1">
                    {SWATCHES.slice(0, 4).map((c) => <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={t.color === c} onClick={() => patch("themes", t.id, { color: c })} className={cx("h-5 w-5 rounded-full border-2", t.color === c ? "border-ink" : "border-transparent")} style={{ background: c }} />)}
                  </div>
                  <IconButton label={`Delete theme ${t.name}`} onClick={() => confirm(`Delete the theme "${t.name}"? Goals are kept.`) && deleteTheme(t.id)}><Trash2 size={14} /></IconButton>
                </div>
                {p && <div className="mt-2 flex items-center gap-3"><ProgressBar value={p.progress} label={`${t.name} progress`} /><span className="text-sm tabular-nums">{p.progress}%</span></div>}
                <fieldset className="mt-3">
                  <legend className="mb-1.5 text-xs font-medium text-muted">Goals in this theme</legend>
                  {data.goals.length === 0 ? <p className="text-sm text-muted">No goals yet.</p> : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.goals.map((g) => {
                        const on = goalIds.includes(g.id);
                        const current = data.goal_themes.filter((gt) => gt.goal_id === g.id).map((gt) => gt.theme_id);
                        return <button key={g.id} type="button" aria-pressed={on} onClick={() => setGoalThemes(g.id, on ? current.filter((x) => x !== t.id) : [...current, t.id])}
                          className={cx("rounded-full border px-3 py-1 text-sm min-h-9", on ? "border-gold bg-gold-soft text-gold-ink" : "border-line text-muted hover:text-ink")}>{g.title}</button>;
                      })}
                    </div>
                  )}
                </fieldset>
              </Card>
            );
          })}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim() && create(name)) setName(""); }}>
            <input aria-label="New theme name" className="field" placeholder="New theme, e.g. Rest and restoration" value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" variant="primary"><Plus size={16} /> Create</Button>
          </form>
        </div>

        <aside className="space-y-4">
          <Card>
            <p className="eyebrow mb-2">Suggested from your wishlist</p>
            {suggestions.length === 0 ? <p className="text-sm text-muted">Add more dreams to your wishlist to see suggestions.</p> : (
              <ul className="space-y-3">
                {suggestions.map((s) => (
                  <li key={s.name}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{s.name}</span>
                      <Button size="sm" variant="soft" onClick={() => create(s.name, s.matches)}>Add</Button>
                    </div>
                    <p className="text-xs text-muted">{s.matches.slice(0, 3).join(" · ")}{s.matches.length > 3 ? ` +${s.matches.length - 3}` : ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <p className="eyebrow mb-2">Example themes</p>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_THEMES.filter((e) => !data.themes.some((t) => t.name === e.name)).map((e) => <button key={e.name} type="button" onClick={() => create(e.name)} className="rounded-full border border-line px-3 py-1 text-sm text-muted hover:border-gold hover:text-ink min-h-9">+ {e.name}</button>)}
            </div>
          </Card>
          <p className="text-sm text-muted">Next: <Link href="/plan" className="text-gold-ink underline">map your goals to months</Link>.</p>
          <Badge tone="neutral">{data.themes.length} themes</Badge>
        </aside>
      </div>
    </div>
  );
}
