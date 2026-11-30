import { LocalBackend } from "./local";
import { SupabaseBackend } from "./supabase";
import type { Backend } from "./types";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let instance: Backend | null = null;

export function getBackend(): Backend {
  if (!instance) instance = isSupabaseConfigured ? new SupabaseBackend(SUPABASE_URL, SUPABASE_ANON_KEY) : new LocalBackend();
  return instance;
}

export type { Backend, AuthUser, Devotional } from "./types";
export { BackendError } from "./types";
