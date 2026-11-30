import { NextResponse } from "next/server";
import { adminClient, serverClient } from "@/lib/supabase-server";
import { BillingNotConfigured, getStripe, siteUrl } from "@/lib/stripe-server";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** Opens the Stripe Customer Portal: cancel, switch monthly ↔ annual, update card, invoices. */
export async function POST(req: Request) {
  try {
    const sb = await serverClient();
    const { data: auth } = await sb.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    if (!rateLimit(`portal:${auth.user.id}`, 5, 5)) return NextResponse.json({ error: "Please wait a moment and try again." }, { status: 429 });
    const { data: customer } = await adminClient().from("billing_customers").select("stripe_customer_id").eq("user_id", auth.user.id).maybeSingle();
    if (!customer) return NextResponse.json({ error: "There's no billing account yet. Choose a plan first." }, { status: 404 });
    const session = await getStripe().billingPortal.sessions.create({ customer: customer.stripe_customer_id, return_url: `${siteUrl(req)}/settings#billing` });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    if (e instanceof BillingNotConfigured) return NextResponse.json({ error: e.message }, { status: 503 });
    console.error("portal failed", e);
    return NextResponse.json({ error: "We couldn't open billing. Please try again." }, { status: 500 });
  }
}
