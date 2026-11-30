"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { getBackend } from "@/lib/backend";
import { annualSavings, daysLeft, formatPrice, type BillingPlan } from "@/lib/billing";
import { formatDate } from "@/lib/dates";
import { Badge, Button, cx } from "./ui";

/** Thin banner under the header: trial days left, or read-only after the trial. */
export function TrialBanner() {
  const e = useStore((s) => s.entitlement);
  if (!e) return null;
  if (e.reason === "trial") {
    const left = daysLeft(e.trialEndsAt);
    return (
      <div className="no-print flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-line bg-gold-soft/60 px-4 py-2 text-sm text-ink">
        <span><Sparkles size={14} className="mr-1 inline text-gold" />{left <= 1 ? "Your free trial ends today." : `${left} days left in your free trial.`} No card needed.</span>
        <Link href="/settings#billing" className="font-semibold text-gold-ink underline">See plans</Link>
      </div>
    );
  }
  if (e.reason === "grace") {
    return (
      <div className="no-print flex flex-wrap items-center justify-center gap-x-3 border-b border-line bg-blush-soft px-4 py-2 text-sm">
        <span>Your last payment didn't go through. Please update your card to keep planning.</span>
        <Link href="/settings#billing" className="font-semibold text-rose-ink underline">Update billing</Link>
      </div>
    );
  }
  if (!e.hasAccess) {
    return (
      <div className="no-print flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-line bg-surface-2 px-4 py-2.5 text-sm" role="status">
        <span><Lock size={14} className="mr-1 inline" />Your free trial has ended. Your plan is safe — you can view and export everything.</span>
        <Link href="/settings#billing" className="font-semibold text-gold-ink underline">Subscribe to keep planning</Link>
      </div>
    );
  }
  return null;
}

/** Plan & billing section for Settings. */
export function BillingCard() {
  const e = useStore((s) => s.entitlement);
  const plans = useStore((s) => s.billingPlans);
  const refresh = useStore((s) => s.refreshEntitlement);
  const toast = useStore((s) => s.toast);
  const [busy, setBusy] = useState<string | null>(null);
  const enabled = getBackend().billingEnabled;
  const savings = annualSavings(plans);

  useEffect(() => {
    const status = new URLSearchParams(location.search).get("billing");
    if (status === "success") {
      toast("Thank you! Your subscription is being confirmed.", "success");
      let n = 0;
      const t = setInterval(() => { void refresh(); if (++n >= 5) clearInterval(t); }, 2000);
      return () => clearInterval(t);
    }
    if (status === "canceled") toast("Checkout was canceled. Nothing was charged.", "info");
  }, [refresh, toast]);

  async function go(path: string, body?: object) {
    setBusy(path);
    try {
      const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) throw new Error(json.error ?? "Something went wrong. Please try again.");
      location.assign(json.url);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Something went wrong.", "error");
      setBusy(null);
    }
  }

  if (!e) return null;
  const subscribed = e.reason === "subscription" || e.reason === "grace";
  const status =
    e.reason === "trial" ? `Free trial · ${daysLeft(e.trialEndsAt)} days left (ends ${formatDate(e.trialEndsAt!.slice(0, 10), { month: "long", day: "numeric" })})`
    : e.reason === "subscription" ? `${plans.find((p) => p.id === e.planId)?.name ?? "Active"} plan${e.cancelAtPeriodEnd && e.currentPeriodEnd ? ` · ends ${formatDate(e.currentPeriodEnd.slice(0, 10), { month: "long", day: "numeric", year: "numeric" })}` : e.currentPeriodEnd ? ` · renews ${formatDate(e.currentPeriodEnd.slice(0, 10), { month: "long", day: "numeric", year: "numeric" })}` : ""}`
    : e.reason === "complimentary" ? "Complimentary membership"
    : e.reason === "grace" ? "Payment issue · please update your card"
    : "Trial ended · read-only";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={e.hasAccess ? "sage" : "neutral"}>{status}</Badge>
        <span className="text-sm text-muted">Both journeys are included. No ads. Your data is never deleted if you stop subscribing.</span>
      </div>
      {!subscribed && e.reason !== "complimentary" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {plans.map((p: BillingPlan) => (
            <div key={p.id} className={cx("rounded-xl border-2 p-4", p.interval === "year" ? "border-gold" : "border-line")}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{p.name}</p>
                {p.interval === "year" && savings ? <Badge tone="gold">Save {savings}%</Badge> : null}
              </div>
              <p className="mt-1"><span className="display text-3xl">{formatPrice(p)}</span> <span className="text-muted">/ {p.interval}</span></p>
              {p.interval === "year" && <p className="text-xs text-muted">{formatPrice({ unit_amount: Math.round(p.unit_amount / 12), currency: p.currency })} a month, billed yearly</p>}
              <Button variant={p.interval === "year" ? "primary" : "secondary"} className="mt-3 w-full" disabled={!enabled || !!busy} onClick={() => go("/api/billing/checkout", { planId: p.id })}>
                {busy === "/api/billing/checkout" ? "Opening checkout…" : e.reason === "trial" ? "Choose plan (keeps your free days)" : `Subscribe ${p.interval === "year" ? "yearly" : "monthly"}`}
              </Button>
            </div>
          ))}
        </div>
      )}
      {(subscribed || e.subscriptionStatus) && (
        <Button className="mt-3" disabled={!enabled || !!busy} onClick={() => go("/api/billing/portal")}>Manage billing, cancel or switch plans</Button>
      )}
      {!enabled && (
        <p className="mt-3 rounded-md border border-tan bg-tan-soft p-3 text-xs text-muted">
          Payments aren't connected in this environment yet, so these buttons are disabled. They use Stripe in test mode once it's configured (see README → Billing). No real charges can happen until live billing is approved.
        </p>
      )}
      <p className="mt-3 text-xs text-muted">Promo and referral codes can be entered at checkout. Prices in US dollars; taxes may apply.</p>
    </div>
  );
}
