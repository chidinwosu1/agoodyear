"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/backend";
import { Button, cx } from "@/components/ui";
import { JOURNEY, PRINCIPLES, TAGLINE } from "@/content/planner";

export default function LoginPage() {
  const phase = useStore((s) => s.phase);
  const signIn = useStore((s) => s.signIn);
  const signUp = useStore((s) => s.signUp);
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (phase === "ready") router.replace("/");
    if (phase === "needs_plan") router.replace("/onboarding");
  }, [phase, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    setBusy(true);
    try {
      if (mode === "signup") await signUp(email, password, name);
      else await signIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-surface-2 p-12 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-blush/50 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-gold-soft blur-3xl" />
        <div className="relative">
          <p className="font-script text-6xl">The Good Year</p>
          <p className="eyebrow mt-2 text-gold-ink">Begin with God</p>
          <p className="display mt-10 max-w-md text-4xl leading-tight">{TAGLINE}</p>
          <p className="mt-4 max-w-md text-muted">You do not need to have everything figured out on day one. Dream first — then give it structure, time, and consistent action.</p>
        </div>
        <ol className="relative grid grid-cols-2 gap-3 text-sm">
          {JOURNEY.map((j, i) => (
            <li key={j.step} className="rounded-2xl bg-surface/70 p-3">
              <span className="text-xs font-semibold text-gold-ink">0{i + 1}</span> <span className="font-semibold">{j.step}</span>
              <p className="text-muted">{j.text}</p>
            </li>
          ))}
        </ol>
        <p className="relative text-xs tracking-[0.2em] text-muted">{PRINCIPLES.join(" · ").toUpperCase()}</p>
      </section>

      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center lg:hidden">
            <p className="font-script text-5xl">The Good Year</p>
            <p className="eyebrow mt-1 text-gold-ink">Begin with God</p>
            <p className="mt-3 text-sm text-muted">{TAGLINE}</p>
          </div>
          <h1 className="display text-4xl">{mode === "signup" ? "Begin your good year" : "Welcome back"}</h1>
          <p className="mt-1 text-sm text-muted">{mode === "signup" ? "Create your private planner." : "Sign in to continue your plan."}</p>

          <div role="tablist" aria-label="Account" className="mt-6 grid grid-cols-2 rounded-full bg-surface-2 p-1 text-sm">
            {(["signup", "signin"] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => { setMode(m); setError(null); }}
                className={cx("rounded-full py-2 font-medium", mode === m ? "bg-surface shadow-card" : "text-muted")}>
                {m === "signup" ? "Create account" : "Sign in"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {mode === "signup" && (
              <div>
                <label htmlFor="name" className="mb-1.5 block text-sm font-medium">First name</label>
                <input id="name" className="field" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input id="email" type="email" className="field" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
              <input id="password" type="password" className="field" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
              <p id="pw-hint" className="mt-1 text-xs text-muted">At least 8 characters.</p>
            </div>
            {error && <p role="alert" className="rounded-xl bg-blush-soft px-3 py-2 text-sm text-danger">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "One moment…" : mode === "signup" ? "Create my planner" : "Sign in"}</Button>
          </form>

          {!isSupabaseConfigured && (
            <p className="mt-6 rounded-2xl border border-gold/40 bg-gold-soft/40 p-3 text-xs text-muted">
              <strong className="text-ink">Demo mode.</strong> No account server is configured, so your account and plan are stored privately in this browser only.
              Connect Supabase (see README) for real accounts across devices.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
