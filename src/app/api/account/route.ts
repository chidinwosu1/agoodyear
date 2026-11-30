import { NextResponse } from "next/server";
import { adminClient, serverClient } from "@/lib/supabase-server";

/** Deletes the signed-in user. All of their rows cascade via `on delete cascade` foreign keys to auth.users. */
export async function DELETE() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return NextResponse.json({ error: "Not available in demo mode." }, { status: 400 });
  const sb = await serverClient();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    const admin = adminClient();
    const { error: delErr } = await admin.auth.admin.deleteUser(data.user.id);
    if (delErr) throw delErr;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not delete the account." }, { status: 500 });
  }
}
