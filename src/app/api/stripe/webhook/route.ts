import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { adminClient } from "@/lib/supabase-server";
import { BillingNotConfigured, getStripe } from "@/lib/stripe-server";

export const runtime = "nodejs";

/**
 * Stripe webhook. Every event is signature-verified, recorded once (idempotent), and applied in order.
 * Subscription state is always re-read from Stripe, so duplicates or out-of-order events can't corrupt access.
 * Customer data is never deleted here — losing access only makes the planner read-only.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Not configured" }, { status: 400 });

  let stripe: Stripe;
  let event: Stripe.Event;
  try {
    stripe = getStripe();
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch (e) {
    if (e instanceof BillingNotConfigured) return NextResponse.json({ error: e.message }, { status: 503 });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = adminClient();
  const { error: dup } = await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  if (dup) {
    if (dup.code === "23505") return NextResponse.json({ received: true, duplicate: true }); // already processed
    return NextResponse.json({ error: "Storage unavailable" }, { status: 500 }); // Stripe will retry
  }

  try {
    let subscriptionId: string | null = null;
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        subscriptionId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id ?? null;
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        subscriptionId = (event.data.object as Stripe.Subscription).id;
        break;
      case "invoice.paid":
      case "invoice.payment_failed": {
        const inv = event.data.object as Stripe.Invoice & { subscription?: string | { id: string } | null };
        subscriptionId = typeof inv.subscription === "string" ? inv.subscription : inv.subscription?.id ?? null;
        break;
      }
    }
    if (subscriptionId) await syncSubscription(stripe, admin, subscriptionId, event.created);
    return NextResponse.json({ received: true });
  } catch (e) {
    console.error("webhook processing failed", event.type, e);
    await admin.from("stripe_events").delete().eq("id", event.id); // allow Stripe's retry to process it
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

async function syncSubscription(stripe: Stripe, admin: ReturnType<typeof adminClient>, id: string, eventCreated: number) {
  const sub = await stripe.subscriptions.retrieve(id);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = sub.metadata?.user_id;
  if (!userId) {
    const { data } = await admin.from("billing_customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
    userId = data?.user_id;
  }
  if (!userId) throw new Error(`No user for customer ${customerId}`);

  const item = sub.items.data[0];
  const priceId = item?.price?.id ?? null;
  const { data: plan } = priceId ? await admin.from("billing_plans").select("id").eq("stripe_price_id", priceId).maybeSingle() : { data: null };
  const periodEnd = (item as unknown as { current_period_end?: number })?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;

  const { data: existing } = await admin.from("subscriptions").select("last_event_at").eq("id", sub.id).maybeSingle();
  const eventAt = new Date(eventCreated * 1000).toISOString();
  if (existing?.last_event_at && existing.last_event_at > eventAt) return; // a newer event already applied

  const { error } = await admin.from("subscriptions").upsert({
    id: sub.id,
    user_id: userId,
    plan_id: plan?.id ?? null,
    stripe_price_id: priceId,
    status: sub.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
    trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
    last_event_at: eventAt,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  await admin.from("billing_customers").upsert({ user_id: userId, stripe_customer_id: customerId });
}
