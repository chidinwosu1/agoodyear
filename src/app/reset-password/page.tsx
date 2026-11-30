"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getBackend } from "@/lib/backend";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui";

/** Reached from the reset email link; Supabase signs the user in from the link, then they choose a new password. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      await getBackend().updatePassword(password);
      useStore.getState().toast("Your password was updated.", "success");
      await useStore.getState().init();
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? `${err.message} The link may have expired — request a new one.` : "Something went wrong.");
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
        <h1 className="display text-[2rem] leading-tight">Choose a new password</h1>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate method="post" action="">
          <div>
            <label htmlFor="pw" className="mb-1.5 block text-sm font-medium">New password</label>
            <input id="pw" type="password" autoComplete="new-password" minLength={8} className="field" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
            <p id="pw-hint" className="mt-1 text-xs text-muted">At least 8 characters.</p>
          </div>
          <div>
            <label htmlFor="pw2" className="mb-1.5 block text-sm font-medium">Confirm new password</label>
            <input id="pw2" type="password" autoComplete="new-password" className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {error && <p role="alert" className="rounded-xl bg-blush-soft px-3 py-2 text-sm text-danger">{error}</p>}
          <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
        </form>
        <Link href="/forgot-password" className="mt-6 text-sm text-gold-ink underline">Request a new link</Link>
      </main>
    </>
  );
}
