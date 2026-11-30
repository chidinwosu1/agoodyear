import { defaultProfile, uid } from "../defaults";
import { detectTimeZone } from "../dates";
import { emptyPlanData, PLAN_TABLES, type AnnualPlan, type PlanData, type PlanTables, type Profile, type TableName } from "../types";
import { BackendError, type AuthUser, type Backend } from "./types";
import { computeEntitlement, DEFAULT_PLANS, type BillingPlan, type Entitlement } from "../billing";

/**
 * Demo Mode: everything is stored in this browser's localStorage, namespaced per local account.
 * Passwords are salted + hashed (SHA-256) so they are never stored in plain text — but this is a
 * convenience for trying the app, not a security boundary. Use Supabase for real accounts.
 */
const NS = "goodyear:v1";
interface LocalAccount { id: string; email: string; salt: string; hash: string }

function ls(): Storage {
  if (typeof window === "undefined") throw new BackendError("Local storage is only available in the browser.");
  return window.localStorage;
}
function read<T>(key: string, fallback: T): T {
  try {
    const raw = ls().getItem(`${NS}:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    ls().setItem(`${NS}:${key}`, JSON.stringify(value));
  } catch {
    throw new BackendError("This browser's storage is full or unavailable. Export your data, then free up space.");
  }
}
function del(key: string) {
  ls().removeItem(`${NS}:${key}`);
}

async function hash(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class LocalBackend implements Backend {
  mode = "local" as const;

  private session(): string | null {
    return read<string | null>("session", null);
  }
  private requireUser(): string {
    const id = this.session();
    if (!id) throw new BackendError("Please sign in again.");
    return id;
  }
  private planKey(planId: string) {
    return `u:${this.requireUser()}:plan:${planId}`;
  }
  private plansKey() {
    return `u:${this.requireUser()}:plans`;
  }
  private assertPlanOwned(planId: string) {
    if (!read<AnnualPlan[]>(this.plansKey(), []).some((p) => p.id === planId)) throw new BackendError("That plan could not be found.");
  }

  async currentUser(): Promise<AuthUser | null> {
    const id = this.session();
    if (!id) return null;
    const acct = read<LocalAccount[]>("accounts", []).find((a) => a.id === id);
    return acct ? { id: acct.id, email: acct.email } : null;
  }

  async signUp(email: string, password: string, firstName: string): Promise<AuthUser> {
    const accounts = read<LocalAccount[]>("accounts", []);
    const e = email.trim().toLowerCase();
    if (accounts.some((a) => a.email === e)) throw new BackendError("An account with that email already exists on this device. Try signing in.");
    const salt = uid();
    const acct: LocalAccount = { id: uid(), email: e, salt, hash: await hash(password, salt) };
    write("accounts", [...accounts, acct]);
    write("session", acct.id);
    write(`u:${acct.id}:profile`, defaultProfile(acct.id, firstName.trim() || null, detectTimeZone()));
    return { id: acct.id, email: e };
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const e = email.trim().toLowerCase();
    const acct = read<LocalAccount[]>("accounts", []).find((a) => a.email === e);
    if (!acct || (await hash(password, acct.salt)) !== acct.hash) throw new BackendError("That email and password don't match an account on this device.");
    write("session", acct.id);
    return { id: acct.id, email: acct.email };
  }

  async signOut() {
    del("session");
  }

  async deleteAccount() {
    const id = this.requireUser();
    const prefix = `${NS}:u:${id}:`;
    for (const k of Object.keys(ls())) if (k.startsWith(prefix)) ls().removeItem(k);
    write("accounts", read<LocalAccount[]>("accounts", []).filter((a) => a.id !== id));
    del("session");
  }

  async getProfile(user: AuthUser): Promise<Profile> {
    return read<Profile>(`u:${user.id}:profile`, defaultProfile(user.id, null, detectTimeZone()));
  }
  async saveProfile(profile: Profile) {
    if (profile.id !== this.requireUser()) throw new BackendError("Not allowed.");
    write(`u:${profile.id}:profile`, profile);
  }

  async listPlans() {
    return read<AnnualPlan[]>(this.plansKey(), []).sort((a, b) => a.year - b.year);
  }
  async createPlan(plan: AnnualPlan) {
    const plans = read<AnnualPlan[]>(this.plansKey(), []);
    if (plans.some((p) => p.year === plan.year)) throw new BackendError(`You already have a plan for ${plan.year}.`);
    write(this.plansKey(), [...plans, plan]);
    write(this.planKey(plan.id), emptyPlanData());
  }
  async updatePlan(id: string, patch: Partial<AnnualPlan>) {
    write(this.plansKey(), read<AnnualPlan[]>(this.plansKey(), []).map((p) => (p.id === id ? { ...p, ...patch, updated_at: new Date().toISOString() } : p)));
  }
  async deletePlan(id: string) {
    write(this.plansKey(), read<AnnualPlan[]>(this.plansKey(), []).filter((p) => p.id !== id));
    del(this.planKey(id));
  }

  async loadPlan(planId: string): Promise<PlanData> {
    this.assertPlanOwned(planId);
    const data = read<PlanData>(this.planKey(planId), emptyPlanData());
    for (const t of PLAN_TABLES) data[t] ??= [] as never;
    return data;
  }

  private mutate(planId: string, fn: (d: PlanData) => void) {
    this.assertPlanOwned(planId);
    const data = read<PlanData>(this.planKey(planId), emptyPlanData());
    for (const t of PLAN_TABLES) data[t] ??= [] as never;
    fn(data);
    write(this.planKey(planId), data);
  }
  private planIdFor(table: TableName, id: string): string | null {
    const plans = read<AnnualPlan[]>(this.plansKey(), []);
    for (const p of plans) {
      const d = read<PlanData>(this.planKey(p.id), emptyPlanData());
      if ((d[table] as { id: string }[] | undefined)?.some((r) => r.id === id)) return p.id;
    }
    return null;
  }

  async insert<K extends TableName>(table: K, rows: PlanTables[K][]) {
    const byPlan = new Map<string, PlanTables[K][]>();
    rows.forEach((r) => byPlan.set(r.plan_id, [...(byPlan.get(r.plan_id) ?? []), r]));
    for (const [planId, rs] of byPlan) this.mutate(planId, (d) => void (d[table] as PlanTables[K][]).push(...rs));
  }
  async update<K extends TableName>(table: K, id: string, patch: Partial<PlanTables[K]>) {
    const planId = this.planIdFor(table, id);
    if (!planId) throw new BackendError("That item no longer exists.");
    this.mutate(planId, (d) => {
      (d[table] as PlanTables[K][]) = (d[table] as PlanTables[K][]).map((r) => (r.id === id ? { ...r, ...patch, id, plan_id: r.plan_id, updated_at: new Date().toISOString() } : r));
    });
  }
  async remove(table: TableName, ids: string[]) {
    const set = new Set(ids);
    for (const p of read<AnnualPlan[]>(this.plansKey(), [])) {
      this.mutate(p.id, (d) => {
        (d[table] as { id: string }[]) = (d[table] as { id: string }[]).filter((r) => !set.has(r.id));
      });
    }
  }
  async importPlanData(planId: string, data: PlanData) {
    this.mutate(planId, (d) => {
      for (const t of PLAN_TABLES) (d[t] as unknown[]).push(...((data[t] as unknown[]) ?? []));
    });
  }

  async listDevotionals() {
    return [];
  }

  billingEnabled = false;

  async getEntitlement(profile: Profile): Promise<Entitlement> {
    let started = profile.trial_started_at;
    if (!started) {
      // Accounts created before trials existed start their trial now.
      started = new Date().toISOString();
      write(`u:${profile.id}:profile`, { ...profile, trial_started_at: started });
    }
    return computeEntitlement({ trialStartedAt: started });
  }

  async getBillingPlans(): Promise<BillingPlan[]> {
    return DEFAULT_PLANS;
  }

  async requestPasswordReset(): Promise<void> {
    throw new BackendError("Password reset needs a connected account server. In demo mode, create a new account on this device instead.");
  }

  async updatePassword(password: string): Promise<void> {
    const id = this.requireUser();
    const accounts = read<LocalAccount[]>("accounts", []);
    const salt = uid();
    const h = await hash(password, salt);
    write("accounts", accounts.map((a) => (a.id === id ? { ...a, salt, hash: h } : a)));
  }
}
