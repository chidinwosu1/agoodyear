"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button, cx, Skeleton } from "@/components/ui";
import { DEFAULT_CATEGORIES, JOURNEY, PRINCIPLES, TAGLINE } from "@/content/planner";
import { CORE_VALUES, JOURNEY_LIST, getJourney } from "@/content/journeys";

const BASE_STEPS = ["welcome", "name", "year", "vision", "word", "scripture", "goodyear", "areas"] as const;
type StepKey = (typeof BASE_STEPS)[number] | "values";
function stepsFor(askValues: boolean): StepKey[] {
  return askValues ? ["welcome", "name", "year", "vision", "word", "values", "scripture", "goodyear", "areas"] : [...BASE_STEPS];
}

function defaultYear() {
  const now = new Date();
  return now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
}

function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const startNew = params.get("new") === "1";
  const phase = useStore((s) => s.phase);
  const profile = useStore((s) => s.profile);
  const plan = useStore((s) => s.plan);
  const plans = useStore((s) => s.plans);
  const { createPlan, updatePlan, updateProfile, switchPlan } = useStore.getState();

  const editingPlan = startNew ? null : plan;
  const [step, setStep] = useState(() => (editingPlan && !editingPlan.onboarding_complete ? Math.max(1, editingPlan.onboarding_step) : 0));
  const [name, setName] = useState(profile?.first_name ?? "");
  const [year, setYear] = useState(String(startNew ? Math.max(defaultYear(), ...plans.map((p) => p.year + 1)) : editingPlan?.year ?? defaultYear()));
  const [vision, setVision] = useState(editingPlan?.vision ?? "");
  const [word, setWord] = useState(editingPlan?.word_of_year ?? "");
  const [scriptureRef, setScriptureRef] = useState(editingPlan?.scripture_ref ?? "");
  const [scriptureText, setScriptureText] = useState(editingPlan?.scripture_text ?? "");
  const [goodYear, setGoodYear] = useState(editingPlan?.good_year_answer ?? "");
  const [areas, setAreas] = useState<string[]>(editingPlan?.focus_areas ?? []);
  const [coreValues, setCoreValues] = useState<string[]>(editingPlan?.core_values ?? []);
  const journey = getJourney(profile?.journey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePlanId, setActivePlanId] = useState<string | null>(editingPlan?.id ?? null);

  useEffect(() => {
    if (phase === "signed_out") router.replace("/login");
  }, [phase, router]);

  const STEPS = stepsFor(journey.onboarding.askValues);
  const total = STEPS.length - 1;
  const key = STEPS[Math.min(step, total)];

  async function save(nextStep: number, mode: "next" | "finish" | "later" = "next") {
    const finish = mode === "finish";
    setError(null);
    setBusy(true);
    try {
      if (key === "name" && name.trim() !== (profile?.first_name ?? "")) await updateProfile({ first_name: name.trim() || null });
      let id = activePlanId;
      if (key === "year" && !id) {
        const y = Number(year);
        if (!Number.isInteger(y) || y < 2000 || y > 2200) throw new Error("Please choose a year between 2000 and 2200.");
        const existing = useStore.getState().plans.find((p) => p.year === y);
        if (existing) {
          await switchPlan(existing.id);
          id = existing.id;
        } else {
          const created = await createPlan(y);
          if (!created) throw new Error("We couldn't start that plan.");
          id = created.id;
        }
        setActivePlanId(id);
      }
      if (id) {
        await updatePlan({
          vision: vision.trim() || null,
          word_of_year: word.trim() || null,
          scripture_ref: scriptureRef.trim() || null,
          scripture_text: scriptureText.trim() || null,
          good_year_answer: goodYear.trim() || null,
          focus_areas: areas,
          core_values: coreValues,
          onboarding_step: Math.max(nextStep, 1),
          ...(finish ? { onboarding_complete: true } : {}),
        });
      }
      if (mode === "finish") router.push("/wishlist");
      else if (mode === "later") router.push("/");
      else setStep(nextStep);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function exploreDemo() {
    setBusy(true);
    const y = new Date().getFullYear();
    const existing = useStore.getState().plans.find((p) => p.year === y);
    if (existing) {
      setError(`You already have a ${y} plan. Sample data can be added as a separate year from Settings.`);
      setBusy(false);
      return;
    }
    const created = await createPlan(y, { demo: true });
    setBusy(false);
    if (created) router.push("/");
  }

  const canGoBack = step > 0 && !(activePlanId && step === 3 && !editingPlan);
  const needsPlanFirst = step >= 3 && !activePlanId;
  useEffect(() => {
    if (needsPlanFirst) setStep(2);
  }, [needsPlanFirst]);

  const subcats = useMemo(() => DEFAULT_CATEGORIES, []);

  if (phase === "loading") return <div className="mx-auto max-w-xl p-8"><Skeleton className="h-96" /></div>;

  return (
    <>
    <div className="paint h-2" aria-hidden />
    <main id="main" className="mx-auto flex min-h-[calc(100dvh-1rem)] max-w-2xl flex-col px-4 py-8 sm:py-12">
      <div className="mb-8 flex items-center justify-between">
        <img src="/brand/logo-title.webp" alt="The Good Year" className="h-14 w-auto rounded-lg" />
        {step > 0 && <p className="text-sm text-muted">Step {step} of {total}</p>}
      </div>
      {step > 0 && (
        <div className="mb-8 flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, i) => <span key={i} className={cx("h-1 flex-1 rounded-full", i < step ? "bg-gold" : "bg-surface-2")} />)}
        </div>
      )}

      <section className="flex-1" aria-live="polite">
        {key === "welcome" && (
          <div>
            <div className="mb-6 overflow-hidden rounded-xl">
              <img src="/brand/logo-lockup.webp" alt="The Good Year — Faith & Purpose Planner. Dream, plan, pray, achieve." className="block w-full" />
            </div>
            <p className="eyebrow">The Good Year / {journey.subtitle}</p>
            <h1 className="display mt-2 text-[2.4rem] leading-tight">{journey.onboarding.welcomeTitle}</h1>
            <p className="mt-3 text-lg text-muted">{TAGLINE} {journey.onboarding.welcomeBody}</p>
            <fieldset className="mt-8">
              <legend className="mb-3 text-sm font-semibold">Choose your journey <span className="font-normal text-muted">· you can switch anytime in Settings</span></legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {JOURNEY_LIST.map((j, i) => (
                  <button key={j.id} type="button" aria-pressed={journey.id === j.id} onClick={() => void updateProfile({ journey: j.id })}
                    className={cx("rounded-xl border-2 p-4 text-left transition", journey.id === j.id ? "border-ink bg-surface shadow-card" : "border-line bg-surface/60 hover:border-gold")}>
                    <span className="mb-2 block h-1.5 w-12" style={{ background: `var(${i === 0 ? "--paint-blue" : "--paint-magenta"})` }} aria-hidden />
                    <span className="display block text-xl">{j.name}</span>
                    <span className="text-sm font-semibold text-gold-ink">{j.subtitle}</span>
                    <span className="mt-1 block text-sm text-muted">{j.description}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <ol className="mt-8 grid gap-3 sm:grid-cols-2">
              {JOURNEY.map((j, i) => (
                <li key={j.step} className="rounded-2xl border border-line bg-surface p-4">
                  <span className="text-xs font-bold" style={{ color: `var(${["--paint-blue","--paint-magenta","--paint-orange","--paint-violet","--paint-teal","--paint-red"][i]})` }}>0{i + 1}</span>
                  <p className="display text-xl">{j.step}</p>
                  <p className="text-sm text-muted">{j.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 rounded-2xl bg-blush-soft/70 p-4 text-sm">You do not need to have everything figured out on day one. Every question is optional, and you can come back anytime. Progress matters more than perfection.</p>
            <p className="mt-4 text-xs font-bold tracking-[0.12em] text-label">{journey.principles.join(" / ").toUpperCase()}</p>
          </div>
        )}

        {key === "name" && (
          <Question title="What should we call you?" hint="Just your first name is perfect.">
            <input aria-label="First name" className="field text-lg" autoFocus value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </Question>
        )}

        {key === "year" && (
          <Question title="Which year are you planning?" hint="You can plan any year, and keep a separate plan for each one.">
            <input aria-label="Planning year" type="number" min={2000} max={2200} className="field max-w-40 text-lg" value={year} onChange={(e) => setYear(e.target.value)} disabled={!!activePlanId} />
            {activePlanId && <p className="mt-2 text-sm text-muted">Your {year} plan is saved. You can start another year anytime from Settings.</p>}
          </Question>
        )}

        {key === "vision" && (
          <Question title={journey.onboarding.visionTitle} hint={journey.onboarding.visionHint}>
            <textarea aria-label="Personal vision for the year" className="field min-h-40 text-lg" autoFocus value={vision} onChange={(e) => setVision(e.target.value)} placeholder="This is the year I…" />
          </Question>
        )}

        {key === "word" && (
          <Question title="Choose a word for your year." hint="One word to return to when life gets full — e.g. Steadfast, Rest, Bold, Faithful.">
            <input aria-label="Word of the year" className="field text-lg" maxLength={60} autoFocus value={word} onChange={(e) => setWord(e.target.value)} />
          </Question>
        )}

        {key === "values" && (
          <Question title="Which values will guide your year?" hint="Choose 3–5. You can change them anytime under Purpose → Core values.">
            <div className="flex flex-wrap gap-2">
              {CORE_VALUES.map((v) => {
                const on = coreValues.includes(v);
                return (
                  <button key={v} type="button" aria-pressed={on} onClick={() => setCoreValues(on ? coreValues.filter((x) => x !== v) : [...coreValues, v])}
                    className={cx("rounded-lg border px-3 py-1.5 text-sm transition min-h-10", on ? "border-gold bg-gold-soft font-semibold text-gold-ink" : "border-line bg-surface text-muted hover:text-ink")}>{v}</button>
                );
              })}
            </div>
            {coreValues.length > 0 && <p className="mt-3 text-sm text-muted">{coreValues.length} chosen</p>}
          </Question>
        )}

        {key === "scripture" && (
          <Question title={journey.onboarding.inspirationTitle} hint={journey.onboarding.inspirationHint}>
            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {journey.inspiration.map((s, i) => {
                const on = scriptureText === s.text;
                return (
                  <button key={i} type="button" aria-pressed={on} onClick={() => { setScriptureRef(s.source ?? ""); setScriptureText(s.text); }}
                    className={cx("rounded-lg border p-3 text-left text-sm transition", on ? "border-gold bg-gold-soft/60" : "border-line bg-surface hover:border-gold/60")}>
                    <span className="block leading-snug">“{s.text}”</span>
                    {s.source && <span className="text-xs font-bold text-tan-ink">{s.source}</span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr]">
              <input aria-label={journey.terms.showReference ? "Scripture reference" : "Source (optional)"} className="field" placeholder={journey.terms.showReference ? "Reference" : "Source (optional)"} value={scriptureRef} onChange={(e) => setScriptureRef(e.target.value)} />
              <input aria-label={journey.terms.showReference ? "Scripture text" : "Your guiding statement"} className="field" placeholder={journey.terms.showReference ? "Verse text" : "Your own statement"} value={scriptureText} onChange={(e) => setScriptureText(e.target.value)} />
            </div>
          </Question>
        )}

        {key === "goodyear" && (
          <Question title="What would make this a good year?" hint="Picture December. What happened that made you grateful?">
            <textarea aria-label="What would make this a good year?" className="field min-h-40 text-lg" autoFocus value={goodYear} onChange={(e) => setGoodYear(e.target.value)} />
          </Question>
        )}

        {key === "areas" && (
          <Question title="Which areas of life would you like to grow in?" hint="Choose as many as you like. We'll use these to start your wishlist.">
            <div className="space-y-5">
              {subcats.map((top) => (
                <fieldset key={top.name}>
                  <legend className="eyebrow mb-2">{top.name}</legend>
                  <div className="flex flex-wrap gap-2">
                    {top.children.map((c) => {
                      const on = areas.includes(c);
                      return (
                        <button key={c} type="button" aria-pressed={on} onClick={() => setAreas(on ? areas.filter((a) => a !== c) : [...areas, c])}
                          className={cx("rounded-full border px-3 py-1.5 text-sm transition min-h-10", on ? "border-gold bg-gold-soft text-gold-ink" : "border-line bg-surface text-muted hover:text-ink")}>
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </Question>
        )}
      </section>

      {error && <p role="alert" className="mt-4 rounded-xl bg-blush-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <div>
          {canGoBack && <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={busy}><ArrowLeft size={16} /> Back</Button>}
        </div>
        <div className="flex flex-wrap gap-2">
          {key === "welcome" ? (
            <>
              <Button onClick={exploreDemo} disabled={busy}>Explore with sample data</Button>
              <Button variant="primary" onClick={() => setStep(1)} disabled={busy}>Start my plan <ArrowRight size={16} /></Button>
            </>
          ) : (
            <>
              {activePlanId && <Button variant="ghost" onClick={() => save(step, "later")} disabled={busy}>Save & finish later</Button>}
              {step > 2 && step < total && <Button variant="ghost" onClick={() => save(step + 1)} disabled={busy}>Skip</Button>}
              {step < total ? (
                <Button variant="primary" onClick={() => save(step + 1)} disabled={busy}>Continue <ArrowRight size={16} /></Button>
              ) : (
                <Button variant="primary" onClick={() => save(step, "finish")} disabled={busy}>Start dreaming <ArrowRight size={16} /></Button>
              )}
            </>
          )}
        </div>
      </footer>
    </main>
    <div className="paint h-2" aria-hidden />
    </>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="display text-[2rem] leading-tight sm:text-[2.5rem]">{title}</h1>
      {hint && <p className="mt-2 text-muted">{hint}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}
