#!/usr/bin/env node
// Fails if any table created in supabase/migrations is missing "enable row level security".
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = "supabase/migrations";
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
const created = [...sql.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)].map((m) => m[1]);
const direct = new Set([...sql.matchAll(/alter table public\.(\w+) enable row level security/gi)].map((m) => m[1]));
// Tables enabled through the loop in the initial migration
const loop = sql.match(/foreach t in array array\[([\s\S]*?)\] loop\s+execute format\('alter table public\.%I enable row level security'/i);
if (loop) for (const m of loop[1].matchAll(/'(\w+)'/g)) direct.add(m[1]);
const missing = created.filter((t) => !direct.has(t));
if (missing.length) {
  console.error(`Row-level security is not enabled on: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`RLS enabled on all ${created.length} tables.`);
