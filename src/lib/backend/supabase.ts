import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultProfile } from "../defaults";
import { detectTimeZone } from "../dates";
import { emptyPlanData, PLAN_TABLES, type AnnualPlan, type PlanData, type PlanTables, type Profile, type TableName } from "../types";
import { BackendError, type AuthUser, type Backend, type Devotional } from "./types";
import { computeEntitlement, DEFAULT_PLANS, type BillingPlan, type Entitlement } from "../billing";

function fail(error: { message: string } | null, friendly?: string): void {
  if (error) throw new BackendError(friendly ?? error.message);
}

/** Supabase backend. Only the public anon key is used in the browser; row-level security scopes every query to auth.uid(). */
export class SupabaseBackend implements Backend {
  mode = "supabase" as const;
  private sb: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.sb = createBrowserClient(url, anonKey);
  }

  async currentUser(): Promise<AuthUser | null> {
    const { data } = await this.sb.auth.getUser();
    return data.user ? { id: data.user.id, email: data.user.email ?? "" } : null;
  }

  async signUp(email: string, password: string, firstName: string) {
    const { data, error } = await this.sb.auth.signUp({ email, password, options: { data: { first_name: firstName }, emailRedirectTo: `${location.origin}/login?verified=1` } });
    fail(error);
    if (!data.user) throw new BackendError("Please check your email to confirm your account.");
    if (!data.session) throw new BackendError("Almost there — please confirm your email, then sign in.");
    return { id: data.user.id, email: data.user.email ?? email };
  }

  async signIn(email: string, password: string) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    fail(error, "That email and password don't match. Please try again.");
    return { id: data.user!.id, email: data.user!.email ?? email };
  }

  async signOut() {
    await this.sb.auth.signOut();
  }

  async deleteAccount() {
    const res = await fetch("/api/account", { method: "DELETE" });
    if (!res.ok) throw new BackendError((await res.json().catch(() => ({}))).error ?? "We couldn't delete your account. Please try again.");
    await this.sb.auth.signOut();
  }

  async getProfile(user: AuthUser): Promise<Profile> {
    const { data, error } = await this.sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
    fail(error);
    if (data) return { ...defaultProfile(user.id, null, detectTimeZone()), ...data } as Profile;
    const p = defaultProfile(user.id, null, detectTimeZone());
    await this.saveProfile(p);
    return p;
  }

  async saveProfile(profile: Profile) {
    const { trial_started_at: _t, ...rest } = profile; // the trial start is set by the database, never by the client
    const { error } = await this.sb.from("profiles").upsert({ ...rest, user_id: profile.id });
    fail(error);
  }

  async listPlans() {
    const { data, error } = await this.sb.from("annual_plans").select("*").order("year");
    fail(error);
    return (data ?? []) as AnnualPlan[];
  }
  async createPlan(plan: AnnualPlan) {
    const { error } = await this.sb.from("annual_plans").insert(plan);
    fail(error, error?.message.includes("duplicate") ? `You already have a plan for ${plan.year}.` : undefined);
  }
  async updatePlan(id: string, patch: Partial<AnnualPlan>) {
    const { error } = await this.sb.from("annual_plans").update(patch).eq("id", id);
    fail(error);
  }
  async deletePlan(id: string) {
    const { error } = await this.sb.from("annual_plans").delete().eq("id", id);
    fail(error);
  }

  async loadPlan(planId: string): Promise<PlanData> {
    const out = emptyPlanData();
    const results = await Promise.all(PLAN_TABLES.map((t) => this.sb.from(t).select("*").eq("plan_id", planId)));
    results.forEach((r, i) => {
      fail(r.error);
      (out[PLAN_TABLES[i]] as unknown[]) = (r.data ?? []).map(stripOwner);
    });
    return out;
  }

  async insert<K extends TableName>(table: K, rows: PlanTables[K][]) {
    if (!rows.length) return;
    const { error } = await this.sb.from(table).insert(rows);
    fail(error);
  }
  async update<K extends TableName>(table: K, id: string, patch: Partial<PlanTables[K]>) {
    const { id: _id, plan_id: _p, created_at: _c, updated_at: _u, ...rest } = patch as Record<string, unknown>;
    const { error } = await this.sb.from(table).update(rest).eq("id", id);
    fail(error);
  }
  async remove(table: TableName, ids: string[]) {
    if (!ids.length) return;
    const { error } = await this.sb.from(table).delete().in("id", ids);
    fail(error);
  }

  async importPlanData(_planId: string, data: PlanData) {
    // wishlist_items ↔ goals reference each other: insert wishlist without the back-link, then goals, then patch the link.
    const links = data.wishlist_items.filter((w) => w.converted_goal_id).map((w) => ({ id: w.id, converted_goal_id: w.converted_goal_id }));
    const order: TableName[] = [
      "life_categories", "themes", "accountability_partners", "wishlist_items", "goals", "goal_themes", "monthly_plans",
      "goal_months", "milestones", "weekly_plans", "activities", "recurring_activities", "checkins", "prayers", "reflections", "notifications",
    ];
    for (const t of order) {
      let rows = data[t] as PlanTables[typeof t][];
      if (t === "wishlist_items") rows = (rows as PlanTables["wishlist_items"][]).map((w) => ({ ...w, converted_goal_id: null })) as never;
      if (t === "activities") {
        // parents before subtasks
        const acts = rows as PlanTables["activities"][];
        rows = [...acts.filter((a) => !a.parent_activity_id), ...acts.filter((a) => a.parent_activity_id)] as never;
      }
      for (let i = 0; i < rows.length; i += 500) await this.insert(t, rows.slice(i, i + 500) as never);
    }
    for (const l of links) await this.update("wishlist_items", l.id, { converted_goal_id: l.converted_goal_id });
  }

  billingEnabled = process.env.NEXT_PUBLIC_BILLING_ENABLED === "true";

  async getEntitlement(profile: Profile): Promise<Entitlement> {
    const { data, error } = await this.sb.rpc("entitlement");
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) {
      // If the check itself fails, fall back to the trial clock rather than locking anyone out. The database still enforces access.
      return computeEntitlement({ trialStartedAt: profile.trial_started_at ?? new Date().toISOString() });
    }
    return {
      hasAccess: !!row.has_access,
      reason: row.reason,
      trialEndsAt: row.trial_ends_at,
      subscriptionStatus: row.subscription_status,
      planId: row.plan_id,
      currentPeriodEnd: row.current_period_end,
      cancelAtPeriodEnd: !!row.cancel_at_period_end,
    };
  }

  async getBillingPlans(): Promise<BillingPlan[]> {
    const { data, error } = await this.sb.from("billing_plans").select("id, name, interval, currency, unit_amount").eq("active", true).order("sort");
    return error || !data?.length ? DEFAULT_PLANS : (data as BillingPlan[]);
  }

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` });
    fail(error);
  }

  async updatePassword(password: string): Promise<void> {
    const { error } = await this.sb.auth.updateUser({ password });
    fail(error);
  }

  async listDevotionals(): Promise<Devotional[]> {
    const { data } = await this.sb.from("devotionals").select("id, slug, title, author, book, scripture_ref, body").eq("published", true).order("sort_order");
    return (data ?? []) as Devotional[];
  }
}

function stripOwner<T extends Record<string, unknown>>(row: T): T {
  const { user_id: _u, ...rest } = row;
  return rest as T;
}
