import { describe, expect, it } from "vitest";
import { annualSavings, checkoutTrialEnd, computeEntitlement, daysLeft, DEFAULT_PLANS } from "@/lib/billing";

const now = new Date("2027-01-10T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const daysAhead = (n: number) => new Date(now.getTime() + n * 86_400_000).toISOString();

describe("entitlements", () => {
  it("gives full access during the 7-day free trial without a card", () => {
    const e = computeEntitlement({ trialStartedAt: daysAgo(3), now });
    expect(e).toMatchObject({ hasAccess: true, reason: "trial" });
    expect(daysLeft(e.trialEndsAt, now)).toBe(4);
  });
  it("ends access (read-only, data kept) when the trial is over and there's no subscription", () => {
    expect(computeEntitlement({ trialStartedAt: daysAgo(8), now })).toMatchObject({ hasAccess: false, reason: "none" });
  });
  it("trial length is configurable", () => {
    expect(computeEntitlement({ trialStartedAt: daysAgo(8), trialDays: 14, now }).reason).toBe("trial");
  });
  it("an active subscription wins", () => {
    const e = computeEntitlement({ trialStartedAt: daysAgo(400), subscriptions: [{ status: "canceled", current_period_end: daysAgo(100) }, { status: "active", plan_id: "annual-usd", current_period_end: daysAhead(200) }], now });
    expect(e).toMatchObject({ hasAccess: true, reason: "subscription", planId: "annual-usd" });
  });
  it("failed payments get a grace period before access pauses", () => {
    expect(computeEntitlement({ trialStartedAt: daysAgo(90), subscriptions: [{ status: "past_due", current_period_end: daysAgo(3) }], now })).toMatchObject({ hasAccess: true, reason: "grace" });
    expect(computeEntitlement({ trialStartedAt: daysAgo(90), subscriptions: [{ status: "past_due", current_period_end: daysAgo(10) }], now }).hasAccess).toBe(false);
  });
  it("complimentary memberships grant access until they expire", () => {
    expect(computeEntitlement({ trialStartedAt: daysAgo(90), grants: [{ expires_at: null }], now }).reason).toBe("complimentary");
    expect(computeEntitlement({ trialStartedAt: daysAgo(90), grants: [{ expires_at: daysAgo(1) }], now }).hasAccess).toBe(false);
  });
  it("a canceled subscription keeps access until the period ends (Stripe keeps it active), then stops", () => {
    expect(computeEntitlement({ trialStartedAt: daysAgo(90), subscriptions: [{ status: "active", cancel_at_period_end: true, current_period_end: daysAhead(5) }], now })).toMatchObject({ hasAccess: true, cancelAtPeriodEnd: true });
    expect(computeEntitlement({ trialStartedAt: daysAgo(90), subscriptions: [{ status: "canceled", current_period_end: daysAgo(1) }], now }).hasAccess).toBe(false);
  });
});

describe("pricing", () => {
  it("annual saves about 50% versus monthly", () => {
    expect(annualSavings(DEFAULT_PLANS)).toBe(50);
  });
  it("subscribing during the trial keeps the remaining free days (if at least 48h remain)", () => {
    expect(checkoutTrialEnd(daysAhead(5), false, now)).toBe(Math.floor(new Date(daysAhead(5)).getTime() / 1000));
    expect(checkoutTrialEnd(daysAhead(1), false, now)).toBeUndefined();
    expect(checkoutTrialEnd(daysAhead(5), true, now)).toBeUndefined();
  });
});
