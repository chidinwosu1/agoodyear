import { NextResponse } from "next/server";
import { z } from "zod";
import { adminClient, serverClient } from "@/lib/supabase-server";
import { BillingNotConfigured, getStripe, siteUrl } from "@/lib/stripe-server";
import { checkoutTrialEnd } from "@/lib/billing";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const Body = z.object({ planId: z.string().min(1).max(60) });

/** Starts Stripe Checkout for a subscription. Remaining free-trial days carry over, so nobody is charged early. */
export async function POST(req: Request) {
  try {
    const sb = await serverClient();
    const { data: auth } = await sb.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    if (!rateLimit(`checkout:${auth.user.id}`, 5, 5)) return NextResponse.json({ error: "Please wait a moment and try again." }, { status: 429 });

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });

    const admin = adminClient();
    const { data: plan } = await admin.from("billing_plans").select("*").eq("id", parsed.data.planId).eq("active", true).maybeSingle();
    if (!plan?.stripe_price_id) return NextResponse.json({ error: "That plan isn't available yet." }, { status: 400 });

    const stripe = getStripe();
    const { data: existing } = await admin.from("billing_customers").select("stripe_customer_id").eq("user_id", auth.user.id).maybeSingle();
    let customerId = existing?.stripe_customer_id as string | undefined;
    if (!customerId) {
      const customer = await stripe.customers.create(
        { email: auth.user.email, metadata: { user_id: auth.user.id } },
        { idempotencyKey: `customer:${auth.user.id}` },
      );
      customerId = customer.id;
      await admin.from("billing_customers").upsert({ user_id: auth.user.id, stripe_customer_id: customerId });
    }

    const { data: ent } = await sb.rpc("entitlement");
    const row = Array.isArray(ent) ? ent[0] : ent;
    if (row?.reason === "subscription") return NextResponse.json({ error: "You already have an active subscription. Manage it from Plan & billing." }, { status: 409 });
    const { count } = await admin.from("subscriptions").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id);
    const trialEnd = checkoutTrialEnd(row?.trial_ends_at ?? null, (count ?? 0) > 0);

    const origin = siteUrl(req);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
      allow_promotion_codes: true,
      subscription_data: { metadata: { user_id: auth.user.id, plan_id: plan.id }, ...(trialEnd ? { trial_end: trialEnd } : {}) },
      client_reference_id: auth.user.id,
      success_url: `${origin}/settings?billing=success#billing`,
      cancel_url: `${origin}/settings?billing=canceled#billing`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    if (e instanceof BillingNotConfigured) return NextResponse.json({ error: e.message }, { status: 503 });
    console.error("checkout failed", e);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again." }, { status: 500 });
  }
}
