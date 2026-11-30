"use client";

import { create } from "zustand";
import { getBackend, BackendError, type AuthUser } from "./backend";
import { makePlan, makeRow } from "./defaults";
import { emptyPlanData, type AnnualPlan, type PlanData, type PlanTables, type Profile, type TableName } from "./types";
import { validateRow } from "./validation";
import { seedCategories } from "./seed";
import type { BillingPlan, Entitlement } from "./billing";

export type Phase = "loading" | "signed_out" | "needs_plan" | "ready" | "error";

interface Toast {
  id: number;
  message: string;
  kind: "info" | "error" | "success";
}

interface State {
  phase: Phase;
  user: AuthUser | null;
  profile: Profile | null;
  plans: AnnualPlan[];
  plan: AnnualPlan | null;
  data: PlanData;
  pending: number;
  lastSavedAt: number | null;
  toasts: Toast[];
  fatal: string | null;
  entitlement: Entitlement | null;
  billingPlans: BillingPlan[];
  refreshEntitlement(): Promise<void>;
  /** True when edits are allowed; otherwise explains (once) and returns false. Data is never deleted. */
  canEdit(table?: TableName): boolean;

  init(): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, firstName: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;

  createPlan(year: number, opts?: { demo?: boolean; fields?: Partial<AnnualPlan> }): Promise<AnnualPlan | null>;
  switchPlan(id: string): Promise<void>;
  updatePlan(patch: Partial<AnnualPlan>): Promise<void>;
  deletePlan(id: string): Promise<void>;
  updateProfile(patch: Partial<Profile>): Promise<void>;

  insert<K extends TableName>(table: K, fields: Partial<PlanTables[K]>): PlanTables[K] | null;
  insertMany<K extends TableName>(table: K, rows: Partial<PlanTables[K]>[]): PlanTables[K][];
  patch<K extends TableName>(table: K, id: string, fields: Partial<PlanTables[K]>): boolean;
  remove(table: TableName, ids: string | string[]): void;

  toast(message: string, kind?: Toast["kind"]): void;
  dismissToast(id: number): void;
}

let toastSeq = 0;

function errMessage(e: unknown): string {
  if (e instanceof BackendError) return e.message;
  if (e instanceof Error) return e.message || "Something went wrong.";
  return "Something went wrong.";
}

export const useStore = create<State>((set, get) => {
  /**
   * Run a persistence call, tracking the saving indicator and rolling back on failure.
   * Writes are serialized so that dependent writes (e.g. insert a goal, then link the wishlist item to it)
   * always reach the database in the order the user made them.
   */
  let queue: Promise<void> = Promise.resolve();
  function persist(op: () => Promise<void>, rollback?: () => void): Promise<void> {
    set((s) => ({ pending: s.pending + 1 }));
    queue = queue.then(async () => {
      try {
        await op();
        set((s) => ({ pending: s.pending - 1, lastSavedAt: Date.now() }));
      } catch (e) {
        set((s) => ({ pending: s.pending - 1 }));
        rollback?.();
        get().toast(`We couldn't save that change. ${errMessage(e)}`, "error");
      }
    });
    return queue;
  }

  async function loadUser(user: AuthUser) {
    const be = getBackend();
    const [profile, plans] = await Promise.all([be.getProfile(user), be.listPlans()]);
    const [entitlement, billingPlans] = await Promise.all([be.getEntitlement(profile), be.getBillingPlans()]);
    set({ entitlement, billingPlans });
    let plan = plans.find((p) => p.id === profile.active_plan_id) ?? null;
    if (!plan && plans.length) {
      const thisYear = new Date().getFullYear();
      plan = plans.find((p) => p.year === thisYear) ?? plans[plans.length - 1];
    }
    if (!plan) {
      set({ user, profile, plans, plan: null, data: emptyPlanData(), phase: "needs_plan" });
      return;
    }
    const data = await be.loadPlan(plan.id);
    set({ user, profile, plans, plan, data, phase: "ready" });
  }

  return {
    phase: "loading",
    user: null,
    profile: null,
    plans: [],
    plan: null,
    data: emptyPlanData(),
    pending: 0,
    lastSavedAt: null,
    toasts: [],
    fatal: null,
    entitlement: null,
    billingPlans: [],

    async refreshEntitlement() {
      const profile = get().profile;
      if (!profile) return;
      try {
        set({ entitlement: await getBackend().getEntitlement(profile) });
      } catch {}
    },

    canEdit(table) {
      const e = get().entitlement;
      if (!e || e.hasAccess || table === "notifications") return true;
      get().toast("Your free trial has ended. Your plan is safe and you can still view and export it — subscribe in Settings to keep planning.", "info");
      return false;
    },

    async init() {
      try {
        const user = await getBackend().currentUser();
        if (!user) return set({ phase: "signed_out", user: null });
        await loadUser(user);
      } catch (e) {
        set({ phase: "error", fatal: errMessage(e) });
      }
    },

    async signIn(email, password) {
      const user = await getBackend().signIn(email, password);
      set({ phase: "loading" });
      await loadUser(user);
    },

    async signUp(email, password, firstName) {
      const user = await getBackend().signUp(email, password, firstName);
      const be = getBackend();
      const profile = await be.getProfile(user);
      if (firstName && !profile.first_name) await be.saveProfile({ ...profile, first_name: firstName });
      set({ phase: "loading" });
      await loadUser(user);
    },

    async signOut() {
      await getBackend().signOut();
      set({ phase: "signed_out", user: null, profile: null, plans: [], plan: null, data: emptyPlanData() });
    },

    async deleteAccount() {
      await getBackend().deleteAccount();
      set({ phase: "signed_out", user: null, profile: null, plans: [], plan: null, data: emptyPlanData() });
    },

    async createPlan(year, opts = {}) {
      if (!get().canEdit()) return null;
      const be = getBackend();
      const plan = makePlan(year, opts.fields);
      try {
        await be.createPlan(plan);
        let data: PlanData;
        if (opts.demo) {
          const { buildDemoPlan } = await import("./demo");
          const demo = buildDemoPlan(plan.id, year);
          Object.assign(plan, demo.plan);
          await be.updatePlan(plan.id, demo.plan);
          data = demo.data;
        } else {
          data = emptyPlanData();
          data.life_categories = seedCategories(plan.id);
        }
        await be.importPlanData(plan.id, data);
        const profile = get().profile;
        if (profile) {
          const p = { ...profile, active_plan_id: plan.id };
          await be.saveProfile(p);
          set({ profile: p });
        }
        set((s) => ({ plans: [...s.plans, plan].sort((a, b) => a.year - b.year), plan, data, phase: "ready" }));
        return plan;
      } catch (e) {
        get().toast(errMessage(e), "error");
        return null;
      }
    },

    async switchPlan(id) {
      const be = getBackend();
      const plan = get().plans.find((p) => p.id === id);
      if (!plan) return;
      set({ phase: "loading" });
      try {
        const data = await be.loadPlan(id);
        const profile = get().profile;
        if (profile) {
          const p = { ...profile, active_plan_id: id };
          await be.saveProfile(p);
          set({ profile: p });
        }
        set({ plan, data, phase: "ready" });
      } catch (e) {
        set({ phase: "error", fatal: errMessage(e) });
      }
    },

    async updatePlan(patch) {
      const prev = get().plan;
      if (!prev || !get().canEdit()) return;
      const next = { ...prev, ...patch };
      set((s) => ({ plan: next, plans: s.plans.map((p) => (p.id === next.id ? next : p)) }));
      await persist(() => getBackend().updatePlan(prev.id, patch), () => set((s) => ({ plan: prev, plans: s.plans.map((p) => (p.id === prev.id ? prev : p)) })));
    },

    async deletePlan(id) {
      await persist(() => getBackend().deletePlan(id));
      const plans = get().plans.filter((p) => p.id !== id);
      set({ plans });
      if (get().plan?.id === id) {
        if (plans.length) await get().switchPlan(plans[plans.length - 1].id);
        else set({ plan: null, data: emptyPlanData(), phase: "needs_plan" });
      }
    },

    async updateProfile(patch) {
      const prev = get().profile;
      if (!prev) return;
      const next = { ...prev, ...patch };
      set({ profile: next });
      await persist(() => getBackend().saveProfile(next), () => set({ profile: prev }));
    },

    insert(table, fields) {
      const plan = get().plan;
      if (!plan || !get().canEdit(table)) return null;
      const error = validateRow(table, fields as Record<string, unknown>, false);
      if (error) {
        get().toast(error, "error");
        return null;
      }
      const row = makeRow(table, plan.id, fields);
      set((s) => ({ data: { ...s.data, [table]: [...s.data[table], row] } }));
      void persist(
        () => getBackend().insert(table, [row]),
        () => set((s) => ({ data: { ...s.data, [table]: (s.data[table] as { id: string }[]).filter((r) => r.id !== row.id) } })),
      );
      return row;
    },

    insertMany(table, rows) {
      const plan = get().plan;
      if (!plan || !rows.length || !get().canEdit(table)) return [];
      const made = rows.map((f) => makeRow(table, plan.id, f));
      set((s) => ({ data: { ...s.data, [table]: [...s.data[table], ...made] } }));
      const ids = new Set(made.map((r) => r.id));
      void persist(
        () => getBackend().insert(table, made),
        () => set((s) => ({ data: { ...s.data, [table]: (s.data[table] as { id: string }[]).filter((r) => !ids.has(r.id)) } })),
      );
      return made;
    },

    patch(table, id, fields) {
      if (!get().canEdit(table)) return false;
      const error = validateRow(table, fields as Record<string, unknown>, true);
      if (error) {
        get().toast(error, "error");
        return false;
      }
      const prev = (get().data[table] as PlanTables[typeof table][]).find((r) => r.id === id);
      if (!prev) return false;
      const next = { ...prev, ...fields, updated_at: new Date().toISOString() };
      const replace = (row: PlanTables[typeof table]) =>
        set((s) => ({ data: { ...s.data, [table]: (s.data[table] as PlanTables[typeof table][]).map((r) => (r.id === id ? row : r)) } }));
      replace(next);
      void persist(() => getBackend().update(table, id, fields), () => replace(prev));
      return true;
    },

    remove(table, idOrIds) {
      const ids = new Set(Array.isArray(idOrIds) ? idOrIds : [idOrIds]);
      if (!ids.size) return;
      const prevRows = (get().data[table] as { id: string }[]).filter((r) => ids.has(r.id));
      set((s) => ({ data: { ...s.data, [table]: (s.data[table] as { id: string }[]).filter((r) => !ids.has(r.id)) } }));
      void persist(
        () => getBackend().remove(table, [...ids]),
        () => set((s) => ({ data: { ...s.data, [table]: [...s.data[table], ...prevRows] } })),
      );
    },

    toast(message, kind = "info") {
      const id = ++toastSeq;
      set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, kind }] }));
      setTimeout(() => get().dismissToast(id), kind === "error" ? 7000 : 3500);
    },
    dismissToast(id) {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },
  };
});

export const usePlanData = () => useStore((s) => s.data);
export const usePlan = () => useStore((s) => s.plan);
