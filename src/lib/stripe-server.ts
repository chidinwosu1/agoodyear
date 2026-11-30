import "server-only";
import Stripe from "stripe";

/**
 * Stripe client (server only). Test mode is enforced: a live key is refused unless STRIPE_LIVE_APPROVED=true,
 * which should only be set after the owner explicitly approves live billing.
 */
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new BillingNotConfigured("Billing isn't configured on this server yet.");
  if (key.startsWith("sk_live_") && process.env.STRIPE_LIVE_APPROVED !== "true") {
    throw new BillingNotConfigured("Live Stripe keys are blocked until live billing is approved. Use a test key (sk_test_…).");
  }
  return new Stripe(key, { typescript: true, maxNetworkRetries: 2, appInfo: { name: "The Good Year" } });
}

export class BillingNotConfigured extends Error {}

export function siteUrl(req: Request): string {
  return process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
}
