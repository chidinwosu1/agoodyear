#!/usr/bin/env node
/**
 * Verifies row-level security against a real Supabase project: one user's private data
 * cannot be read, changed, deleted, or attached to by another user.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/verify-rls.mjs
 *
 * The service-role key is used ONLY to create and clean up two throwaway test users.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(2);
}

const admin = createClient(url, service, { auth: { persistSession: false } });
const password = `Rls-${randomUUID()}`;
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "✓" : "✗"} ${label}`); if (!ok) failures++; };

async function makeUser(tag) {
  const email = `rls-${tag}-${Date.now()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, client };
}

const a = await makeUser("a");
const b = await makeUser("b");
try {
  const planId = randomUUID();
  const goalId = randomUUID();
  check(!(await a.client.from("annual_plans").insert({ id: planId, year: 2031, vision: "A's private vision" })).error, "A can create a plan");
  check(!(await a.client.from("goals").insert({ id: goalId, plan_id: planId, title: "A's private goal" })).error, "A can create a goal");
  check(!(await a.client.from("prayers").insert({ plan_id: planId, body: "A's private prayer" })).error, "A can write a prayer");

  const tables = ["annual_plans", "goals", "prayers", "life_categories", "wishlist_items", "reflections", "activities"];
  for (const t of tables) {
    const { data } = await b.client.from(t).select("*");
    check((data ?? []).length === 0, `B sees no rows in ${t}`);
  }
  const upd = await b.client.from("goals").update({ title: "hacked" }).eq("id", goalId).select();
  check((upd.data ?? []).length === 0, "B cannot update A's goal");
  const del = await b.client.from("goals").delete().eq("id", goalId).select();
  check((del.data ?? []).length === 0, "B cannot delete A's goal");
  const attach = await b.client.from("goals").insert({ plan_id: planId, title: "intruder" });
  check(!!attach.error, "B cannot insert rows into A's plan");
  const spoof = await b.client.from("goals").insert({ plan_id: planId, user_id: a.id, title: "spoofed" });
  check(!!spoof.error, "B cannot insert rows as A");
  const still = await a.client.from("goals").select("title").eq("id", goalId).single();
  check(still.data?.title === "A's private goal", "A's goal is unchanged");
  const anonClient = createClient(url, anon, { auth: { persistSession: false } });
  const anonRead = await anonClient.from("goals").select("*");
  check((anonRead.data ?? []).length === 0, "Signed-out visitors see nothing");
} finally {
  await admin.auth.admin.deleteUser(a.id);
  await admin.auth.admin.deleteUser(b.id);
}
console.log(failures ? `\n${failures} check(s) failed` : "\nAll row-level security checks passed.");
process.exit(failures ? 1 : 0);
