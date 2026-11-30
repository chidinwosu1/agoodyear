/**
 * Access rules, mirrored exactly by public.entitlement() in the database (the server is authoritative).
 * Order: paid/active subscription → complimentary grant → past-due grace → free trial → none.
 * Losing access never deletes data: the app becomes read-only with export still available.
 */
export type AccessReason = "subscription" | "complimentary" | "grace" | "trial" | "none";

export interface Entitlement {
  hasAccess: boolean;
  reason: AccessReason;
  trialEndsAt: string | null;
  subscriptionStatus: string | null;
  planId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface BillingPlan {
  id: string;
  name: string;
  interval: "month" | "year";
  currency: string;
  unit_amount: number; // cents
}

/** Defaults; the live values come from the billing_plans / app_config tables. */
export const DEFAULT_PLANS: BillingPlan[] = [
  { id: "monthly-usd", name: "Monthly", interval: "month", currency: "usd", unit_amount: 500 },
  { id: "annual-usd", name: "Annual", interval: "year", currency: "usd", unit_amount: 2999 },
];
export const DEFAULT_TRIAL_DAYS = 7;
export const DEFAULT_GRACE_DAYS = 7;

const DAY = 86_400_000;

export function computeEntitlement(input: {
  trialStartedAt: string;
  trialDays?: number;
  graceDays?: number;
  subscriptions?: { status: string; plan_id?: string | null; current_period_end?: string | null; cancel_at_period_end?: boolean }[];
  grants?: { expires_at: string | null }[];
  now?: Date;
}): Entitlement {
  const now = (input.now ?? new Date()).getTime();
  const trialEnds = new Date(new Date(input.trialStartedAt).getTime() + (input.trialDays ?? DEFAULT_TRIAL_DAYS) * DAY);
  const subs = [...(input.subscriptions ?? [])].sort(
    (a, b) => Number(["active", "trialing"].includes(b.status)) - Number(["active", "trialing"].includes(a.status)) ||
      (b.current_period_end ?? "").localeCompare(a.current_period_end ?? ""),
  );
  const sub = subs[0];
  const activeSub = sub && ["active", "trialing"].includes(sub.status);
  const grant = (input.grants ?? []).some((g) => !g.expires_at || new Date(g.expires_at).getTime() > now);
  const inGrace = sub?.status === "past_due" && !!sub.current_period_end && new Date(sub.current_period_end).getTime() > now - (input.graceDays ?? DEFAULT_GRACE_DAYS) * DAY;
  const inTrial = trialEnds.getTime() > now;
  const reason: AccessReason = activeSub ? "subscription" : grant ? "complimentary" : sub?.status === "past_due" && inGrace ? "grace" : inTrial ? "trial" : "none";
  return {
    hasAccess: reason !== "none",
    reason,
    trialEndsAt: trialEnds.toISOString(),
    subscriptionStatus: sub?.status ?? null,
    planId: sub?.plan_id ?? null,
    currentPeriodEnd: sub?.current_period_end ?? null,
    cancelAtPeriodEnd: !!sub?.cancel_at_period_end,
  };
}

export function daysLeft(iso: string | null, now = new Date()): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY));
}

export function formatPrice(p: Pick<BillingPlan, "unit_amount" | "currency">): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: p.currency.toUpperCase() }).format(p.unit_amount / 100);
}

/** Percentage saved by paying annually instead of 12 monthly payments. */
export function annualSavings(plans: BillingPlan[]): number | null {
  const m = plans.find((p) => p.interval === "month");
  const y = plans.find((p) => p.interval === "year" && p.currency === m?.currency);
  if (!m || !y) return null;
  return Math.round((1 - y.unit_amount / (m.unit_amount * 12)) * 100);
}

/** Stripe requires a trial end at least 48 hours away; shorter remainders start billing immediately. */
export function checkoutTrialEnd(trialEndsAt: string | null, hadSubscriptionBefore: boolean, now = new Date()): number | undefined {
  if (!trialEndsAt || hadSubscriptionBefore) return undefined;
  const end = new Date(trialEndsAt).getTime();
  return end - now.getTime() >= 48 * 3600 * 1000 ? Math.floor(end / 1000) : undefined;
}
