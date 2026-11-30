"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/backend";
import { Button, cx } from "@/components/ui";
import { JOURNEY } from "@/content/planner";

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
  // Until the page is interactive, block submission so the browser never falls back to a native GET submit
  // (which would put the email and password in the address bar).
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    setReady(true);
    if (new URLSearchParams(location.search).get("verified") === "1") {
      setMode("signin");
      setNotice("Your email is confirmed. Sign in to begin your good year.");
    }
  }, []);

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
      const msg = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      if (/confirm your email/i.test(msg)) { setNotice(`We sent a confirmation link to ${email}. Open it to finish creating your planner.`); setMode("signin"); }
      else setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="grid min-h-dvh lg:grid-cols-2">
      <section className="paint-hero relative hidden overflow-hidden lg:block" aria-label="The Good Year — Faith & Purpose Planner">
        <div aria-hidden className="absolute inset-0 bg-black/35" />
        <img src="/brand/cover.webp" alt="The Good Year — Faith & Purpose Planner. Dream, plan, pray, achieve." className="relative h-full w-full object-contain" />
      </section>

      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="-mx-4 -mt-10 mb-8 overflow-hidden lg:hidden">
            <img src="/brand/logo-lockup.webp" alt="The Good Year — Faith & Purpose Planner" className="block w-full" />
            <div className="paint-2 h-2" aria-hidden />
          </div>
          <p className="eyebrow mb-2">The Good Year</p>
          <h1 className="display text-[2rem] leading-tight">{mode === "signup" ? "Begin your good year" : "Welcome back"}</h1>
          <p className="mt-1 text-sm text-muted">{mode === "signup" ? "Create your private planner." : "Sign in to continue your plan."}</p>

          <div role="tablist" aria-label="Account" className="mt-6 grid grid-cols-2 rounded-xl bg-surface-2 p-1 text-sm">
            {(["signup", "signin"] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => { setMode(m); setError(null); }}
                className={cx("rounded-lg py-2 font-semibold", mode === m ? "bg-surface shadow-card" : "text-muted")}>
                {m === "signup" ? "Create account" : "Sign in"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} method="post" action="" className="mt-6 space-y-4" noValidate>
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
              <p id="pw-hint" className="mt-1 flex justify-between text-xs text-muted"><span>At least 8 characters.</span>{mode === "signin" && <Link href="/forgot-password" className="text-gold-ink underline">Forgot password?</Link>}</p>
            </div>
            {notice && <p role="status" className="rounded-md border border-tan bg-tan-soft px-3 py-2 text-sm">{notice}</p>}
            {error && <p role="alert" className="rounded-xl bg-blush-soft px-3 py-2 text-sm text-danger">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !ready}>{busy ? "One moment…" : mode === "signup" ? "Create my planner" : "Sign in"}</Button>
          </form>

          <figure className="mt-8 rounded-md border border-tan bg-tan-soft px-4 py-3 text-center">
            <blockquote className="text-sm">“For we are his workmanship, created in Christ Jesus unto good works.”</blockquote>
            <figcaption className="mt-1 text-xs font-bold text-tan-ink">Ephesians 2:10 · KJV</figcaption>
          </figure>

          {!isSupabaseConfigured && (
            <p className="mt-6 rounded-md border border-tan bg-tan-soft p-3 text-xs text-muted">
              <strong className="text-ink">Demo mode.</strong> No account server is configured, so your account and plan are stored privately in this browser only.
              Connect Supabase (see README) for real accounts across devices.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
