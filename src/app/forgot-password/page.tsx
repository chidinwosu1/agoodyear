"use client";

import Link from "next/link";
import { useState } from "react";
import { getBackend, isSupabaseConfigured } from "@/lib/backend";
import { Button } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Please enter a valid email address.");
    setBusy(true);
    try {
      await getBackend().requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="paint h-2" aria-hidden />
      <main id="main" className="mx-auto flex min-h-[calc(100dvh-1rem)] max-w-sm flex-col justify-center px-4 py-12">
        <img src="/brand/logo-title.webp" alt="The Good Year" className="mb-8 h-14 w-auto self-start rounded-lg" />
        <p className="eyebrow mb-2">The Good Year</p>
        <h1 className="display text-[2rem] leading-tight">Reset your password</h1>
        {sent ? (
          <p className="mt-4 rounded-md border border-tan bg-tan-soft p-4 text-sm" role="status">
            If an account exists for <strong>{email}</strong>, we've sent a link to set a new password. It may take a minute to arrive — check your spam folder too.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate method="post" action="">
            <p className="text-sm text-muted">Enter the email you signed up with and we'll send you a reset link.</p>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input id="email" type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {!isSupabaseConfigured && <p className="text-xs text-muted">Demo mode keeps accounts in this browser only, so email reset isn't available here.</p>}
            {error && <p role="alert" className="rounded-xl bg-blush-soft px-3 py-2 text-sm text-danger">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
          </form>
        )}
        <Link href="/login" className="mt-6 text-sm text-gold-ink underline">Back to sign in</Link>
      </main>
    </>
  );
}
