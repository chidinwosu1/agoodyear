"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, RefreshCw, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { ensureMonthlyPlan, moveGoalToMonth, setGoalThemes, setPrimaryForMonth } from "@/lib/actions";
import { rulesProvider, type GoalSuggestion, type PlanPreview, type PlanningConstraints } from "@/lib/assistant";
import { MONTH_NAMES, PRIORITY_GROUPS } from "@/content/planner";
import { Badge, Button, Card, Check, cx, EmptyState, IconButton, LinkButton, PageHeader, SelectField } from "@/components/ui";
import { useToday } from "@/lib/hooks";

interface Selection {
  include: boolean;
  months: boolean;
  priority: boolean;
  theme: boolean;
  milestones: Record<string, boolean>;
  activities: Record<string, boolean>;
}

export default function BuildPage() {
  const year = useStore((s) => s.plan!.year);
  const data = useStore((s) => s.data);
  const today = useToday();
  const router = useRouter();
  const [c, setC] = useState<PlanningConstraints>({
    hoursPerWeek: 6, budget: null, commitments: "", importantDates: [], pace: "steady", priorities: "",
    startMonth: today.startsWith(String(year)) ? Number(today.slice(5, 7)) : 1,
  });
  const [newDate, setNewDate] = useState({ date: "", label: "" });
  const [preview, setPreview] = useState<PlanPreview | null>(null);
  const [sel, setSel] = useState<Record<string, Selection>>({});
  const [variant, setVariant] = useState(0);
  const [busy, setBusy] = useState(false);

  async function generate(v = variant) {
    setBusy(true);
    const p = await rulesProvider.generate({ year, goals: data.goals, milestones: data.milestones, goalMonths: data.goal_months, constraints: c, variant: v });
    setPreview(p);
    setSel(Object.fromEntries(p.suggestions.map((s) => [s.key, {
      include: true, months: true, priority: !!s.priority, theme: !!s.theme,
      milestones: Object.fromEntries(s.milestones.map((m) => [m.key, true])),
      activities: Object.fromEntries(s.activities.map((a) => [a.key, true])),
    }])));
    setBusy(false);
  }

  function edit(key: string, fn: (s: GoalSuggestion) => GoalSuggestion) {
    setPreview((p) => p && { ...p, suggestions: p.suggestions.map((s) => (s.key === key ? fn(s) : s)) });
  }

  function apply() {
    if (!preview) return;
    const st = useStore.getState();
    let count = 0;
    for (const s of preview.suggestions) {
      const pick = sel[s.key];
      if (!pick?.include) continue;
      count++;
      if (pick.months) {
        for (const m of s.months) moveGoalToMonth(s.goalId, null, m);
        const hasPrimary = useStore.getState().data.goal_months.some((gm) => gm.month === s.primaryMonth && gm.role === "primary" && gm.goal_id !== s.goalId);
        if (!hasPrimary) setPrimaryForMonth(s.primaryMonth, s.goalId);
      }
      if (pick.priority && s.priority) st.patch("goals", s.goalId, { priority_group: s.priority });
      if (pick.theme && s.theme) {
        const existing = useStore.getState().data.themes.find((t) => t.name.toLowerCase() === s.theme!.toLowerCase());
        const theme = existing ?? st.insert("themes", { name: s.theme, sort_order: useStore.getState().data.themes.length });
        if (theme) {
          const current = useStore.getState().data.goal_themes.filter((gt) => gt.goal_id === s.goalId).map((gt) => gt.theme_id);
          if (!current.includes(theme.id)) setGoalThemes(s.goalId, [...current, theme.id]);
        }
      }
      const msIds: Record<string, string> = {};
      s.milestones.forEach((m, i) => {
        if (!pick.milestones[m.key]) return;
        const row = st.insert("milestones", { goal_id: s.goalId, title: m.title, month: m.month, sort_order: i });
        if (row) msIds[m.key] = row.id;
      });
      st.insertMany("activities", s.activities.filter((a) => pick.activities[a.key]).map((a, i) => ({
        title: a.title, goal_id: s.goalId, milestone_id: msIds[a.milestoneKey] ?? null, scheduled_date: a.date, is_priority: true, sort_order: i,
      })));
      const g = useStore.getState().data.goals.find((x) => x.id === s.goalId);
      if (g && (g.status === "idea")) st.patch("goals", g.id, { status: "not_started" });
    }
    for (const mt of preview.monthThemes) {
      const mp = useStore.getState().data.monthly_plans.find((m) => m.month === mt.month) ?? ensureMonthlyPlan(mt.month);
      if (mp && !mp.theme_text) st.patch("monthly_plans", mp.id, { theme_text: mt.theme });
    }
    st.toast(`Added ${count} ${count === 1 ? "goal" : "goals"} to your roadmap.`, "success");
    router.push("/plan");
  }

  const candidateCount = data.goals.filter((g) => g.status !== "completed" && g.status !== "deferred" && g.priority_group !== "later").length;

  return (
    <div>
      <PageHeader eyebrow="Plan" title="Build My Good Year" subtitle="Turn your desires into a realistic roadmap. You'll see a preview first — nothing changes until you choose what to keep." />

      {candidateCount === 0 ? (
        <EmptyState title="Add a few goals first" action={<LinkButton href="/wishlist" variant="primary">Go to wishlist</LinkButton>}>The planner maps your goals across the year. Convert some dreams to goals (and mark any “Later / Not now” you want to skip).</EmptyState>
      ) : !preview ? (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <p className="eyebrow mb-4">A few questions about your season</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="hours" className="mb-1.5 block text-sm font-medium">Hours available per week</label>
                <input id="hours" type="number" min={1} max={80} className="field" value={c.hoursPerWeek} onChange={(e) => setC({ ...c, hoursPerWeek: Math.max(1, Number(e.target.value) || 1) })} />
              </div>
              <div>
                <label htmlFor="budget" className="mb-1.5 block text-sm font-medium">Budget for goals this year ($)</label>
                <input id="budget" type="number" min={0} className="field" value={c.budget ?? ""} onChange={(e) => setC({ ...c, budget: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Optional" />
              </div>
              <SelectField label="Preferred pace" value={c.pace} onChange={(v) => setC({ ...c, pace: (v || "steady") as PlanningConstraints["pace"] })} options={[{ value: "gentle", label: "Gentle — plenty of margin" }, { value: "steady", label: "Steady" }, { value: "ambitious", label: "Ambitious" }]} />
              <SelectField label="Start planning from" value={String(c.startMonth)} onChange={(v) => setC({ ...c, startMonth: Number(v) || 1 })} options={MONTH_NAMES.map((m, i) => ({ value: String(i + 1), label: m }))} />
              <div className="sm:col-span-2">
                <label htmlFor="commit" className="mb-1.5 block text-sm font-medium">Existing commitments</label>
                <textarea id="commit" className="field" value={c.commitments} onChange={(e) => setC({ ...c, commitments: e.target.value })} placeholder="Work travel in spring, caring for family, school schedule…" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prio" className="mb-1.5 block text-sm font-medium">What matters most to you this year?</label>
                <input id="prio" className="field" value={c.priorities} onChange={(e) => setC({ ...c, priorities: e.target.value })} placeholder="e.g. faith, savings, health" />
              </div>
            </div>
            <fieldset className="mt-5">
              <legend className="mb-1.5 text-sm font-medium">Important dates</legend>
              <ul className="mb-2 space-y-1">
                {c.importantDates.map((d, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm"><Badge>{d.date}</Badge> {d.label}<IconButton label="Remove date" onClick={() => setC({ ...c, importantDates: c.importantDates.filter((_, j) => j !== i) })}><Trash2 size={12} /></IconButton></li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <input type="date" aria-label="Important date" className="field max-w-44" value={newDate.date} onChange={(e) => setNewDate({ ...newDate, date: e.target.value })} />
                <input aria-label="What's happening" className="field max-w-xs flex-1" placeholder="Wedding, exams, move…" value={newDate.label} onChange={(e) => setNewDate({ ...newDate, label: e.target.value })} />
                <Button size="sm" onClick={() => { if (newDate.date) { setC({ ...c, importantDates: [...c.importantDates, newDate] }); setNewDate({ date: "", label: "" }); } }}>Add</Button>
              </div>
            </fieldset>
            <Button variant="primary" className="mt-6" onClick={() => generate()} disabled={busy}><Sparkles size={16} /> {busy ? "Thinking…" : "Preview my plan"}</Button>
          </Card>
          <aside className="space-y-4">
            <Card className="bg-sage-soft/50">
              <p className="flex items-center gap-2 font-medium"><ShieldCheck size={18} className="text-sage" /> Private by design</p>
              <p className="mt-2 text-sm text-muted">This planner runs on your device. Your goals, journal and prayers are never sent to an outside service. If AI suggestions are added later, they'll be optional and only used with your explicit consent.</p>
            </Card>
            <Card>
              <p className="eyebrow mb-2">What you'll get</p>
              <ul className="space-y-1 text-sm text-muted">
                <li>• Suggested months, balanced across the year</li>
                <li>• Milestones that break big goals down</li>
                <li>• Weekly activities to get started</li>
                <li>• Priority and theme suggestions</li>
                <li>• Gentle flags for unrealistic timelines or budgets</li>
              </ul>
            </Card>
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          <Card>
            <p className="eyebrow mb-4">Your year at a glance (preview)</p>
            <div className="grid gap-4 md:grid-cols-4">
              {preview.quarters.map((q) => (
                <div key={q.label} className="rounded-2xl bg-surface-2/60 p-4">
                  <p className="text-xs font-semibold text-gold-ink">{q.label}</p>
                  <p className="display text-xl">{q.title}</p>
                  <ul className="mt-2 space-y-1.5 text-sm">{q.months.map((m) => <li key={m.month}><span className="text-xs text-muted">{MONTH_NAMES[m.month - 1]}</span><br />{m.label}</li>)}</ul>
                </div>
              ))}
            </div>
            {preview.notes.length > 0 && <ul className="mt-4 space-y-1 text-sm text-muted">{preview.notes.map((n) => <li key={n}>• {n}</li>)}</ul>}
          </Card>

          <ul className="space-y-4">
            {preview.suggestions.map((s) => {
              const pick = sel[s.key];
              const toggle = (f: Partial<Selection>) => setSel({ ...sel, [s.key]: { ...pick, ...f } });
              return (
                <li key={s.key}>
                  <Card className={cx(!pick.include && "opacity-60")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <Check checked={pick.include} onChange={(v) => toggle({ include: v })} label={`Include “${s.goalTitle}”`} className="display text-2xl" />
                        <p className="ml-7 text-sm text-muted">Primary in {MONTH_NAMES[s.primaryMonth - 1]} · continues {s.months.map((m) => MONTH_NAMES[m - 1].slice(0, 3)).join(", ")}</p>
                      </div>
                      <select aria-label={`Primary month for ${s.goalTitle}`} className="field max-w-40 !py-1.5" value={s.primaryMonth} onChange={(e) => {
                        const pm = Number(e.target.value);
                        edit(s.key, (x) => {
                          const shift = pm - x.primaryMonth;
                          const ms = x.milestones.map((m) => ({ ...m, month: Math.min(12, Math.max(1, m.month + shift)) }));
                          return { ...x, primaryMonth: pm, milestones: ms, months: [...new Set([pm, ...ms.map((m) => m.month)])].sort((a, b) => a - b) };
                        });
                      }}>
                        {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                      </select>
                    </div>

                    {s.warnings.length > 0 && (
                      <ul className="mt-3 space-y-1">{s.warnings.map((w) => <li key={w} className="flex gap-1.5 rounded-xl bg-blush-soft px-3 py-1.5 text-sm text-rose-ink"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {w}</li>)}</ul>
                    )}

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div>
                        <p className="eyebrow mb-2">Milestones</p>
                        {s.milestones.length === 0 ? <p className="text-sm text-muted">This goal already has milestones.</p> : (
                          <ul className="space-y-1.5">
                            {s.milestones.map((m, i) => (
                              <li key={m.key} className="flex items-center gap-2">
                                <Check checked={pick.milestones[m.key]} onChange={(v) => toggle({ milestones: { ...pick.milestones, [m.key]: v } })} label={`Keep milestone ${m.title}`} hideLabel />
                                <input aria-label={`Milestone ${i + 1}`} className="field !py-1.5 text-sm" value={m.title} onChange={(e) => edit(s.key, (x) => ({ ...x, milestones: x.milestones.map((y) => (y.key === m.key ? { ...y, title: e.target.value } : y)) }))} />
                                <select aria-label={`Month for ${m.title}`} className="rounded-lg border border-line bg-surface px-1 py-1.5 text-xs" value={m.month} onChange={(e) => edit(s.key, (x) => ({ ...x, milestones: x.milestones.map((y) => (y.key === m.key ? { ...y, month: Number(e.target.value) } : y)), months: [...new Set([x.primaryMonth, ...x.milestones.map((y) => (y.key === m.key ? Number(e.target.value) : y.month))])].sort((a, b) => a - b) }))}>
                                  {MONTH_NAMES.map((n, j) => <option key={n} value={j + 1}>{n.slice(0, 3)}</option>)}
                                </select>
                              </li>
                            ))}
                          </ul>
                        )}
                        {s.prerequisites.length > 0 && <p className="mt-3 text-xs text-muted"><strong>Prerequisites:</strong> {s.prerequisites.join("; ")}</p>}
                        {s.measurableHint && <p className="mt-1 text-xs text-muted"><strong>Measurable outcome idea:</strong> {s.measurableHint}</p>}
                      </div>
                      <div>
                        <p className="eyebrow mb-2">First weekly activities</p>
                        <ul className="space-y-1.5">
                          {s.activities.map((a, i) => (
                            <li key={a.key} className="flex items-center gap-2">
                              <Check checked={pick.activities[a.key]} onChange={(v) => toggle({ activities: { ...pick.activities, [a.key]: v } })} label={`Keep activity ${a.title}`} hideLabel />
                              <span className="w-12 shrink-0 text-xs text-muted">Week {i + 1}</span>
                              <input aria-label={`Activity ${i + 1}`} className="field !py-1.5 text-sm" value={a.title} onChange={(e) => edit(s.key, (x) => ({ ...x, activities: x.activities.map((y) => (y.key === a.key ? { ...y, title: e.target.value } : y)) }))} />
                            </li>
                          ))}
                        </ul>
                        <div className="mt-3 space-y-1.5 text-sm">
                          <Check checked={pick.months} onChange={(v) => toggle({ months: v })} label="Place on these months" />
                          {s.priority && <div><Check checked={pick.priority} onChange={(v) => toggle({ priority: v })} label={`Set priority: ${PRIORITY_GROUPS.find((p) => p.key === s.priority)?.label}`} /></div>}
                          {s.theme && <div><Check checked={pick.theme} onChange={(v) => toggle({ theme: v })} label={`Add to theme: ${s.theme}`} /></div>}
                        </div>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface/95 p-4 shadow-card backdrop-blur lg:bottom-4">
            <p className="text-sm text-muted">{Object.values(sel).filter((x) => x.include).length} of {preview.suggestions.length} goals selected. Nothing is saved until you apply.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setPreview(null)}>Reject & go back</Button>
              <Button onClick={() => { const v = variant + 1; setVariant(v); void generate(v); }}><RefreshCw size={16} /> Regenerate</Button>
              <Button variant="primary" onClick={apply}>Apply selected</Button>
            </div>
          </div>
          <p className="text-center text-sm text-muted">Prefer to do it by hand? <Link href="/plan" className="text-gold-ink underline">Open the annual plan</Link>.</p>
        </div>
      )}
    </div>
  );
}
