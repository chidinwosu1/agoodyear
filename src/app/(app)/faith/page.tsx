"use client";

import { InspirationQuote, PageInspiration } from "@/components/inspiration";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookOpen, CalendarPlus, ChevronRight, Heart, Plus, Trash2, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { getBackend, type Devotional } from "@/lib/backend";
import { BUNDLED_DEVOTIONALS } from "@/content/devotionals";
import { CORE_VALUES, weeklyInspiration, type GuidedExerciseLike } from "@/content/journeys";
import { AFFIRMATION_STARTERS, MONTH_NAMES } from "@/content/planner";
import { addDays, diffDays, formatDate } from "@/lib/dates";
import { goalProgress } from "@/lib/progress";
import { useJourney, useToday } from "@/lib/hooks";
import type { AccountabilityPartner } from "@/lib/types";
import { ReflectionForm } from "@/components/reflection-form";
import { AutoField, Badge, Button, Card, Check, cx, EmptyState, IconButton, Modal, PageHeader, ProgressBar, SectionTitle, SelectField, Tabs } from "@/components/ui";

type Tab = "today" | "devotionals" | "values" | "exercises" | "prayer" | "gratitude" | "affirmations" | "scripture" | "growth" | "circle";

function FaithInner() {
  const params = useSearchParams();
  const router = useRouter();
  const journey = useJourney();
  const tabs: { value: Tab; label: string }[] = [
    { value: "today", label: "Today" },
    ...(journey.devotionals ? [{ value: "devotionals" as Tab, label: "Devotionals" }] : []),
    ...(journey.onboarding.askValues ? [{ value: "values" as Tab, label: "Core values" }] : []),
    { value: "exercises", label: "Guided exercises" },
    { value: "prayer", label: journey.terms.journal },
    { value: "gratitude", label: "Gratitude" },
    { value: "affirmations", label: "Affirmations" },
    { value: "scripture", label: journey.terms.reflectionTab },
    { value: "growth", label: journey.terms.growthGoals },
    { value: "circle", label: "Accountability circle" },
  ];
  const tab = (tabs.find((t) => t.value === params.get("tab"))?.value ?? "today") as Tab;
  return (
    <div>
      <PageHeader eyebrow={journey.short} title={journey.terms.sectionTitle} subtitle={journey.terms.sectionSubtitle} />
      <Tabs label={`${journey.short} sections`} value={tab} onChange={(v) => router.replace(`/faith?tab=${v}`, { scroll: false })} tabs={tabs} />
      {tab === "today" && <TodayTab />}
      {tab === "devotionals" && <DevotionalsTab />}
      {tab === "values" && <ValuesTab />}
      {tab === "exercises" && <ExercisesTab />}
      {tab === "prayer" && <PrayerTab />}
      {tab === "gratitude" && <JournalTab kind="gratitude" title="Gratitude journal" placeholder="Today I'm grateful for…" />}
      {tab === "affirmations" && <AffirmationsTab />}
      {tab === "scripture" && <ScriptureTab />}
      {tab === "growth" && <GrowthTab />}
      {tab === "circle" && <CircleTab />}
    </div>
  );
}

function TodayTab() {
  const plan = useStore((s) => s.plan)!;
  const journey = useJourney();
  const today = useToday();
  const month = Number(today.slice(5, 7));
  const mp = useStore((s) => s.data.monthly_plans.find((m) => m.month === month));
  const verse = weeklyInspiration(journey, Math.floor(Math.max(0, diffDays(today, `${plan.year}-01-01`)) / 7));
  const affirmations = useStore((s) => s.data.reflections).filter((r) => r.kind === "affirmation");
  const values = plan.core_values ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <p className="eyebrow">{journey.terms.inspirationOfWeek}</p>
        <InspirationQuote className="mt-3" item={verse} />
        <p className="mt-3 text-sm text-muted">{journey.id === "faith" ? "Read it slowly. What is one word or phrase that stands out?" : "Sit with it for a minute. Where could it show up in your week?"}</p>
        <Link href="/faith?tab=scripture" className="mt-3 inline-block text-sm text-gold-ink underline">Write a reflection</Link>
        {values.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="eyebrow mb-2">My core values</p>
            <div className="flex flex-wrap gap-1.5">{values.map((v) => <Badge key={v} tone="gold">{v}</Badge>)}</div>
          </div>
        )}
      </Card>
      <div className="space-y-6">
        {plan.scripture_text && <Card><InspirationQuote label={journey.terms.inspirationOfYear} item={{ text: plan.scripture_text, source: plan.scripture_ref }} /></Card>}
        {mp?.scripture_text && <Card><InspirationQuote label={`${MONTH_NAMES[month - 1]} · ${journey.terms.inspirationOfMonth}`} item={{ text: mp.scripture_text, source: mp.scripture_ref }} />{mp.prayer && <p className="mt-3 text-sm italic text-muted">{mp.prayer}</p>}</Card>}
        <Card className="bg-blush-soft/40">
          <p className="eyebrow mb-2">Speak life</p>
          <p className="display text-2xl">{affirmations[0]?.body ?? AFFIRMATION_STARTERS[journey.id === "faith" ? 0 : 2]}</p>
          <Link href="/faith?tab=affirmations" className="mt-2 inline-block text-sm text-gold-ink underline">Your affirmations</Link>
        </Card>
        <QuickGratitude />
      </div>
    </div>
  );
}

function ValuesTab() {
  const plan = useStore((s) => s.plan)!;
  const updatePlan = useStore((s) => s.updatePlan);
  const [custom, setCustom] = useState("");
  const chosen = plan.core_values ?? [];
  const toggle = (v: string) => void updatePlan({ core_values: chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v] });
  const options = [...new Set([...CORE_VALUES, ...chosen])];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <Card>
        <SectionTitle>Choose 3–5 core values</SectionTitle>
        <p className="mb-3 text-sm text-muted">Values make decisions easier. When a goal connects to a value, it's easier to keep going.</p>
        <div className="flex flex-wrap gap-1.5">
          {options.map((v) => (
            <button key={v} type="button" aria-pressed={chosen.includes(v)} onClick={() => toggle(v)}
              className={cx("rounded-lg border px-3 py-1.5 text-sm min-h-9", chosen.includes(v) ? "border-gold bg-gold-soft font-semibold text-gold-ink" : "border-line text-muted hover:text-ink")}>{v}</button>
          ))}
        </div>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = custom.trim(); if (v && !chosen.includes(v)) { void updatePlan({ core_values: [...chosen, v] }); setCustom(""); } }}>
          <input aria-label="Add your own value" className="field" placeholder="Add your own value" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <Button type="submit" variant="soft">Add</Button>
        </form>
        {chosen.length > 5 && <p className="mt-3 text-sm text-rose-ink">You've chosen {chosen.length}. Fewer values are easier to live by. Which matter most?</p>}
      </Card>
      <Card>
        <SectionTitle>Living my values in {plan.year}</SectionTitle>
        {chosen.length === 0 ? <p className="text-sm text-muted">Choose a few values to reflect on how you'll live them this year.</p> : (
          <ReflectionForm kind="journal" periodKey={`values:${plan.year}`} prompts={chosen.map((v) => ({ key: v, label: `${v}: what will it look like to live this value this year?` }))} rows={2} />
        )}
      </Card>
    </div>
  );
}

function ExercisesTab() {
  const journey = useJourney();
  const year = useStore((s) => s.plan!.year);
  const reflections = useStore((s) => s.data.reflections);
  const [open, setOpen] = useState<string | null>(null);
  const exercise = journey.exercises.find((e) => e.id === open);
  const answered = (id: string) => Object.values(reflections.find((r) => r.kind === "journal" && r.period_key === `exercise:${id}:${year}`)?.answers ?? {}).filter((v) => v.trim()).length;
  if (exercise) return <ExerciseView exercise={exercise} year={year} onBack={() => setOpen(null)} />;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {journey.exercises.map((e) => (
        <li key={e.id}>
          <button type="button" onClick={() => setOpen(e.id)} className="flex h-full w-full items-start justify-between gap-3 rounded-2xl border border-line bg-surface p-5 text-left shadow-card hover:border-gold">
            <span>
              <span className="display block text-xl">{e.title}</span>
              <span className="mt-1 block text-sm text-muted">{e.summary}</span>
              <span className="mt-3 block text-xs text-label">{answered(e.id)} of {e.prompts.length} answered</span>
            </span>
            <ChevronRight size={18} className="mt-1 shrink-0 text-muted" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function ExerciseView({ exercise, year, onBack }: { exercise: GuidedExerciseLike; year: number; onBack: () => void }) {
  return (
    <Card>
      <button type="button" onClick={onBack} className="mb-3 text-sm text-muted hover:text-ink">← All exercises</button>
      <h2 className="display text-2xl">{exercise.title}</h2>
      <p className="mb-4 text-muted">{exercise.summary}</p>
      <ReflectionForm kind="journal" periodKey={`exercise:${exercise.id}:${year}`} prompts={exercise.prompts} />
    </Card>
  );
}

function QuickGratitude() {
  const insert = useStore((s) => s.insert);
  const today = useToday();
  const [v, setV] = useState("");
  return (
    <Card>
      <p className="eyebrow mb-2">One thing I'm grateful for</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim() && insert("reflections", { kind: "gratitude", period_key: today, body: v.trim() })) { setV(""); useStore.getState().toast("Gratitude saved.", "success"); } }}>
        <input aria-label="Gratitude" className="field" value={v} onChange={(e) => setV(e.target.value)} placeholder="Today I'm grateful for…" />
        <Button type="submit" variant="soft">Save</Button>
      </form>
    </Card>
  );
}

function DevotionalsTab() {
  const [remote, setRemote] = useState<Devotional[] | null>(null);
  const [open, setOpen] = useState<Devotional | null>(null);
  useEffect(() => { getBackend().listDevotionals().then(setRemote).catch(() => setRemote([])); }, []);
  const all = [...BUNDLED_DEVOTIONALS, ...(remote ?? [])];
  const books = [...new Set(all.map((d) => d.book ?? "Devotionals"))];
  if (remote === null) return <Card><p className="text-sm text-muted">Loading the library…</p></Card>;
  if (!all.length) {
    return (
      <EmptyState title="The devotional library is ready for its first book">
        This is where the author's original devotionals will live. Content is added only from the original manuscripts — nothing here is invented. (For administrators: see docs/CONTENT.md.)
      </EmptyState>
    );
  }
  return (
    <div className="space-y-6">
      {books.map((b) => (
        <section key={b}>
          <SectionTitle>{b}</SectionTitle>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {all.filter((d) => (d.book ?? "Devotionals") === b).map((d) => (
              <li key={d.id}><button type="button" onClick={() => setOpen(d)} className="w-full rounded-2xl border border-line bg-surface p-4 text-left shadow-card hover:border-gold"><BookOpen size={16} className="text-gold" /><p className="display mt-1 text-xl">{d.title}</p><p className="text-xs text-muted">{d.author}{d.scripture_ref ? ` · ${d.scripture_ref}` : ""}</p></button></li>
            ))}
          </ul>
        </section>
      ))}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""} wide>
        {open && <article className="space-y-3 leading-relaxed"><p className="text-sm text-muted">{open.author}{open.book ? ` · ${open.book}` : ""}</p>{open.body.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</article>}
      </Modal>
    </div>
  );
}

function PrayerTab() {
  const journey = useJourney();
  const prayers = useStore((s) => s.data.prayers);
  const goals = useStore((s) => s.data.goals);
  const { insert, patch, remove } = useStore.getState();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [goalId, setGoalId] = useState("");
  const [filter, setFilter] = useState<"open" | "answered" | "all">("open");
  const list = [...prayers].filter((p) => filter === "all" || (filter === "answered" ? p.answered : !p.answered)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Card>
        <p className="eyebrow mb-3">{journey.terms.journalNew}</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (insert("prayers", { title: title.trim() || null, body: body.trim(), goal_id: goalId || null })) { setTitle(""); setBody(""); setGoalId(""); } }}>
          <div><label htmlFor="pr-title" className="mb-1.5 block text-sm font-medium">Title (optional)</label><input id="pr-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><label htmlFor="pr-body" className="mb-1.5 block text-sm font-medium">{journey.id === "faith" ? "Prayer" : "Intention"}</label><textarea id="pr-body" className="field min-h-32" value={body} onChange={(e) => setBody(e.target.value)} placeholder={journey.terms.journalPlaceholder} /></div>
          <SelectField label="Connect to a goal" value={goalId} onChange={setGoalId} options={[{ value: "", label: "None" }, ...goals.map((g) => ({ value: g.id, label: g.title }))]} />
          <Button type="submit" variant="primary">{journey.id === "faith" ? "Save prayer" : "Save intention"}</Button>
        </form>
        <p className="mt-4 text-xs text-muted">Your journal is private to you.</p>
      </Card>
      <div>
        <Tabs label="Prayer filter" value={filter} onChange={setFilter} tabs={[{ value: "open", label: journey.id === "faith" ? "Praying" : "In progress" }, { value: "answered", label: journey.terms.answered }, { value: "all", label: "All" }]} />
        {list.length === 0 ? <EmptyState title={filter === "answered" ? `${journey.terms.answeredPlural} will gather here` : `No ${journey.terms.journalItem}s yet`} /> : (
          <ul className="space-y-3">
            {list.map((p) => {
              const g = goals.find((x) => x.id === p.goal_id);
              return (
                <li key={p.id}>
                  <Card className="!p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        {p.title && <p className="font-semibold">{p.title}</p>}
                        <p className="whitespace-pre-wrap">{p.body}</p>
                        <p className="mt-1 text-xs text-muted">{formatDate(p.created_at.slice(0, 10))}{g && <> · <Link href={`/goals/${g.id}`} className="text-gold-ink">{g.title}</Link></>}</p>
                      </div>
                      <IconButton label={`Delete ${journey.terms.journalItem}`} onClick={() => confirm(`Delete this ${journey.terms.journalItem}?`) && remove("prayers", p.id)}><Trash2 size={14} /></IconButton>
                    </div>
                    <div className="mt-3 border-t border-line pt-3">
                      <Check checked={p.answered} onChange={(v) => patch("prayers", p.id, { answered: v, answered_at: v ? new Date().toISOString() : null })} label={journey.terms.answered} />
                      {p.answered && <AutoField className="mt-2" label={journey.terms.answeredHow} value={p.answered_note} onSave={(v) => patch("prayers", p.id, { answered_note: v || null })} />}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function JournalTab({ kind, title, placeholder }: { kind: "gratitude" | "scripture"; title: string; placeholder: string }) {
  const entries = useStore((s) => s.data.reflections);
  const { insert, patch, remove } = useStore.getState();
  const today = useToday();
  const [v, setV] = useState("");
  const list = entries.filter((r) => r.kind === kind).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Card>
        <p className="eyebrow mb-3">{title}</p>
        <form onSubmit={(e) => { e.preventDefault(); if (v.trim() && insert("reflections", { kind, period_key: today, body: v.trim() })) setV(""); }}>
          <label htmlFor={`${kind}-new`} className="sr-only">New entry</label>
          <textarea id={`${kind}-new`} className="field min-h-32" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
          <Button type="submit" variant="primary" className="mt-3">Save</Button>
        </form>
      </Card>
      <ul className="space-y-3">
        {list.length === 0 && <EmptyState title="Your entries will appear here" />}
        {list.map((r) => (
          <li key={r.id}><Card className="!p-4">
            <div className="flex items-start gap-2">
              <AutoField className="flex-1" multiline label={formatDate(r.period_key ?? r.created_at.slice(0, 10), { weekday: "long", month: "long", day: "numeric" })} value={r.body} onSave={(val) => patch("reflections", r.id, { body: val })} />
              <IconButton label="Delete entry" onClick={() => confirm("Delete this entry?") && remove("reflections", r.id)}><Trash2 size={14} /></IconButton>
            </div>
          </Card></li>
        ))}
      </ul>
    </div>
  );
}

function AffirmationsTab() {
  const entries = useStore((s) => s.data.reflections);
  const { insert, remove, patch } = useStore.getState();
  const [v, setV] = useState("");
  const list = entries.filter((r) => r.kind === "affirmation");
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Card className="bg-blush-soft/40">
        <p className="eyebrow mb-3">Speak life</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim() && insert("reflections", { kind: "affirmation", body: v.trim() })) setV(""); }}>
          <input aria-label="New affirmation" className="field" value={v} onChange={(e) => setV(e.target.value)} placeholder="I am…" />
          <Button type="submit" variant="primary"><Plus size={16} /></Button>
        </form>
        <p className="mt-4 text-sm text-muted">Need a starting place?</p>
        <ul className="mt-2 space-y-1.5">
          {AFFIRMATION_STARTERS.filter((a) => !list.some((r) => r.body === a)).map((a) => <li key={a}><button type="button" className="text-left text-sm hover:text-gold-ink" onClick={() => insert("reflections", { kind: "affirmation", body: a })}>+ {a}</button></li>)}
        </ul>
      </Card>
      <ul className="space-y-3">
        {list.length === 0 && <EmptyState title="Your affirmations will appear here" />}
        {list.map((r) => (
          <li key={r.id} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <Heart size={16} className="shrink-0 text-rose-ink" />
            <AutoField className="flex-1" hideLabel label="Affirmation" value={r.body} onSave={(val) => patch("reflections", r.id, { body: val })} inputClassName="!border-transparent !bg-transparent display !text-xl" />
            <IconButton label="Delete affirmation" onClick={() => remove("reflections", r.id)}><Trash2 size={14} /></IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScriptureTab() {
  const journey = useJourney();
  const entries = useStore((s) => s.data.reflections);
  const goals = useStore((s) => s.data.goals);
  const { insert, patch, remove } = useStore.getState();
  const [active, setActive] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [goalId, setGoalId] = useState("");
  const list = entries.filter((r) => r.kind === "scripture").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const item = active != null ? journey.inspiration[active] : null;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <SectionTitle>{journey.id === "faith" ? "Scriptures from the planner" : "Statements to reflect on"}</SectionTitle>
        <ul className="grid gap-2 sm:grid-cols-2">
          {journey.inspiration.map((s, i) => (
            <li key={i}><button type="button" onClick={() => setActive(i)} aria-pressed={active === i} className={cx("h-full w-full rounded-lg border p-3 text-left", active === i ? "border-gold bg-gold-soft/50" : "border-line bg-surface hover:border-gold/60")}>
              <span className="block leading-snug">“{s.text}”</span>{s.source && <span className="text-xs font-bold text-tan-ink">{s.source}</span>}
            </button></li>
          ))}
        </ul>
      </div>
      <div className="space-y-4">
        <Card>
          <p className="eyebrow mb-2">{journey.terms.reflectionTab} reflection</p>
          {item ? <InspirationQuote item={item} /> : <p className="text-sm text-muted">Choose one to reflect on.</p>}
          {item && (
            <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); if (body.trim() && insert("reflections", { kind: "scripture", scripture_ref: item.source, title: item.text, body: body.trim(), goal_id: goalId || null })) { setBody(""); setGoalId(""); } }}>
              <label htmlFor="sr-body" className="block text-sm font-medium">{journey.terms.reflectionQuestion}</label>
              <textarea id="sr-body" className="field min-h-28" value={body} onChange={(e) => setBody(e.target.value)} />
              <SelectField label="Connect to a goal" value={goalId} onChange={setGoalId} options={[{ value: "", label: "None" }, ...goals.map((g) => ({ value: g.id, label: g.title }))]} />
              <Button type="submit" variant="primary">Save reflection</Button>
            </form>
          )}
        </Card>
        {list.map((r) => (
          <Card key={r.id} className="!p-4">
            <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold text-tan-ink">{r.scripture_ref ?? (r.title ? `“${r.title}”` : "")}</p><IconButton label="Delete reflection" onClick={() => remove("reflections", r.id)}><Trash2 size={14} /></IconButton></div>
            <AutoField multiline hideLabel label="Reflection" value={r.body} onSave={(v) => patch("reflections", r.id, { body: v })} />
          </Card>
        ))}
      </div>
    </div>
  );
}

function GrowthTab() {
  const journey = useJourney();
  const data = useStore((s) => s.data);
  const faith = journey.id === "faith";
  const areaTop = data.life_categories.filter((c) => (faith ? /spirit|faith/i : /career|learn/i).test(c.name)).map((c) => c.id);
  const cats = new Set([...areaTop, ...data.life_categories.filter((c) => c.parent_id && areaTop.includes(c.parent_id)).map((c) => c.id)]);
  const themeRe = faith ? /spirit|faith|god/i : /growth|learn|personal|habit/i;
  const titleRe = faith ? /god|pray|bible|faith|church/i : /learn|read|book|habit|course|skill|values|grow/i;
  const themes = new Set(data.themes.filter((t) => themeRe.test(t.name)).map((t) => t.id));
  const goals = data.goals.filter((g) => (g.category_id && cats.has(g.category_id)) || data.goal_themes.some((gt) => gt.goal_id === g.id && themes.has(gt.theme_id)) || titleRe.test(g.title));
  return (
    <div className="space-y-4">
      <p className="text-muted">{journey.terms.growthGoalsIntro}</p>
      {goals.length === 0 ? <EmptyState title={`No ${journey.terms.growthGoals.toLowerCase()} goals yet`} action={<Link href="/goals?new=1" className="underline">Create one</Link>} /> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => (
            <li key={g.id}><Card className="!p-5">
              <Link href={`/goals/${g.id}`} className="display text-2xl hover:text-gold-ink">{g.title}</Link>
              <div className="mt-2 flex items-center gap-3"><ProgressBar value={goalProgress(g, data.milestones)} label={`${g.title} progress`} /><span className="text-sm">{goalProgress(g, data.milestones)}%</span></div>
              {g.scripture_text && <p className="mt-3 text-sm italic text-muted">“{g.scripture_text}”{g.scripture_ref ? ` — ${g.scripture_ref}` : ""}</p>}
              {g.prayer && <p className="mt-2 text-sm">{g.prayer}</p>}
            </Card></li>
          ))}
        </ul>
      )}
      {data.recurring_activities.filter((r) => goals.some((g) => g.id === r.goal_id)).map((r) => (
        <p key={r.id} className="text-sm text-muted">Habit: <strong className="text-ink">{r.title}</strong> · {r.completions.length} times so far</p>
      ))}
    </div>
  );
}

const FREQ: Record<AccountabilityPartner["frequency"], { label: string; days: number }> = {
  weekly: { label: "Weekly", days: 7 }, biweekly: { label: "Every two weeks", days: 14 }, monthly: { label: "Monthly", days: 30 }, quarterly: { label: "Quarterly", days: 91 }, as_needed: { label: "As needed", days: 0 },
};

function CircleTab() {
  const data = useStore((s) => s.data);
  const { insert, patch, remove } = useStore.getState();
  const today = useToday();
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState<AccountabilityPartner | null>(null);
  const upcoming = useMemo(() => data.checkins.filter((c) => !c.completed && c.date >= today).sort((a, b) => a.date.localeCompare(b.date)), [data.checkins, today]);

  return (
    <div className="space-y-6">
      <Card className="bg-sage-soft/40 !p-4"><p className="text-sm"><strong>Private by default.</strong> Nothing here is shared, and the app never contacts your partners. You decide when and how to reach out.</p></Card>
      {upcoming.length > 0 && (
        <Card>
          <SectionTitle>Upcoming check-ins</SectionTitle>
          <ul className="divide-y divide-line">
            {upcoming.slice(0, 5).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <Check checked={c.completed} onChange={(v) => patch("checkins", c.id, { completed: v })} label={`${data.accountability_partners.find((p) => p.id === c.partner_id)?.name ?? "Partner"}${c.goal_id ? ` · ${data.goals.find((g) => g.id === c.goal_id)?.title ?? ""}` : ""}`} />
                <Badge tone="blush">{formatDate(c.date, { weekday: "short", month: "short", day: "numeric" })}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {data.accountability_partners.map((p, i) => {
          const goals = data.goals.filter((g) => g.partner_id === p.id);
          const checkins = data.checkins.filter((c) => c.partner_id === p.id).sort((a, b) => b.date.localeCompare(a.date));
          return (
            <li key={p.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <p className="eyebrow">Accountability partner {i + 1}</p>
                  <IconButton label={`Remove ${p.name}`} onClick={() => confirm(`Remove ${p.name} from your circle? Their check-ins will be deleted.`) && (remove("checkins", checkins.map((c) => c.id)), data.goals.filter((g) => g.partner_id === p.id).forEach((g) => patch("goals", g.id, { partner_id: null })), remove("accountability_partners", p.id))}><Trash2 size={14} /></IconButton>
                </div>
                <div className="mt-2 grid gap-3">
                  <AutoField label="Name" required value={p.name} onSave={(v) => patch("accountability_partners", p.id, { name: v.trim() })} />
                  <AutoField label="Contact (optional)" value={p.contact} onSave={(v) => patch("accountability_partners", p.id, { contact: v || null })} />
                  <AutoField multiline rows={2} label="How they can support me" value={p.support} onSave={(v) => patch("accountability_partners", p.id, { support: v || null })} />
                  <SelectField label="Preferred check-in rhythm" value={p.frequency} onChange={(v) => patch("accountability_partners", p.id, { frequency: (v || "monthly") as AccountabilityPartner["frequency"] })} options={Object.entries(FREQ).map(([value, f]) => ({ value, label: f.label }))} />
                </div>
                <fieldset className="mt-3">
                  <legend className="mb-1.5 text-sm font-medium">Associated goals</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {data.goals.map((g) => {
                      const on = g.partner_id === p.id;
                      return <button key={g.id} type="button" aria-pressed={on} onClick={() => patch("goals", g.id, { partner_id: on ? null : p.id })} className={cx("rounded-full border px-3 py-1 text-sm min-h-9", on ? "border-gold bg-gold-soft text-gold-ink" : "border-line text-muted")}>{g.title}</button>;
                    })}
                  </div>
                  {goals.length === 0 && <p className="mt-1 text-xs text-muted">Choose goals they're walking with you on.</p>}
                </fieldset>
                <div className="mt-4 border-t border-line pt-3">
                  <div className="flex items-center justify-between"><p className="text-sm font-medium">Check-ins</p><Button size="sm" variant="ghost" onClick={() => setSchedule(p)}><CalendarPlus size={14} /> Schedule</Button></div>
                  <ul className="mt-2 space-y-2">
                    {checkins.slice(0, 4).map((c) => (
                      <li key={c.id} className="rounded-xl bg-surface-2/60 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <Check size="sm" checked={c.completed} onChange={(v) => patch("checkins", c.id, { completed: v })} label={formatDate(c.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })} />
                          <IconButton label="Delete check-in" className="!h-7 !w-7" onClick={() => remove("checkins", c.id)}><Trash2 size={12} /></IconButton>
                        </div>
                        <AutoField className="mt-1" label="Notes" hideLabel value={c.notes} placeholder="Check-in notes…" onSave={(v) => patch("checkins", c.id, { notes: v || null })} inputClassName="!py-1 text-sm" />
                      </li>
                    ))}
                    {checkins.length === 0 && <li className="text-xs text-muted">No check-ins scheduled yet.</li>}
                  </ul>
                </div>
              </Card>
            </li>
          );
        })}
        <li>
          <Card className="flex h-full flex-col justify-center border-dashed">
            <p className="flex items-center gap-2 font-medium"><Users size={18} /> Add someone to your circle</p>
            <p className="mb-3 text-sm text-muted">Choose people who will encourage honesty, consistency, and growth.</p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (insert("accountability_partners", { name: name.trim() })) setName(""); }}>
              <input aria-label="Partner name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
              <Button type="submit" variant="primary">Add</Button>
            </form>
          </Card>
        </li>
      </ul>
      <PageInspiration slot="circle" />
      <ScheduleCheckins partner={schedule} onClose={() => setSchedule(null)} today={today} />
    </div>
  );
}

function ScheduleCheckins({ partner, onClose, today }: { partner: AccountabilityPartner | null; onClose: () => void; today: string }) {
  const year = useStore((s) => s.plan!.year);
  const goals = useStore((s) => s.data.goals);
  const [date, setDate] = useState(today);
  const [repeat, setRepeat] = useState(false);
  const [goalId, setGoalId] = useState("");
  if (!partner) return null;
  const f = FREQ[partner.frequency];
  function save() {
    const dates = [date];
    if (repeat && f.days) for (let d = addDays(date, f.days); d <= `${year}-12-31`; d = addDays(d, f.days)) dates.push(d);
    useStore.getState().insertMany("checkins", dates.map((d) => ({ partner_id: partner!.id, date: d, goal_id: goalId || null })));
    useStore.getState().toast(`${dates.length} check-in${dates.length > 1 ? "s" : ""} scheduled.`, "success");
    onClose();
  }
  return (
    <Modal open onClose={onClose} title={`Check-in with ${partner.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Schedule</Button></>}>
      <div className="space-y-4">
        <div><label htmlFor="ci-date" className="mb-1.5 block text-sm font-medium">Date</label><input id="ci-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <SelectField label="About (optional)" value={goalId} onChange={setGoalId} options={[{ value: "", label: "General" }, ...goals.map((g) => ({ value: g.id, label: g.title }))]} />
        {f.days > 0 && <Check checked={repeat} onChange={setRepeat} label={`Repeat ${f.label.toLowerCase()} through December`} />}
      </div>
    </Modal>
  );
}

export default function FaithPage() {
  return <Suspense><FaithInner /></Suspense>;
}
