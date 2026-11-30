import type { AnnualPlan, PlanData, PlanTables, Profile, TableName } from "../types";
import type { BillingPlan, Entitlement } from "../billing";

export interface AuthUser {
  id: string;
  email: string;
}

export interface Devotional {
  id: string;
  slug: string;
  title: string;
  author: string;
  book: string | null;
  scripture_ref: string | null;
  body: string;
}

/** Storage + auth contract. Both the Supabase and the browser-local backends implement it. */
export interface Backend {
  mode: "supabase" | "local";
  currentUser(): Promise<AuthUser | null>;
  signUp(email: string, password: string, firstName: string): Promise<AuthUser>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;

  getProfile(user: AuthUser): Promise<Profile>;
  saveProfile(profile: Profile): Promise<void>;

  listPlans(): Promise<AnnualPlan[]>;
  createPlan(plan: AnnualPlan): Promise<void>;
  updatePlan(id: string, patch: Partial<AnnualPlan>): Promise<void>;
  deletePlan(id: string): Promise<void>;

  loadPlan(planId: string): Promise<PlanData>;
  insert<K extends TableName>(table: K, rows: PlanTables[K][]): Promise<void>;
  update<K extends TableName>(table: K, id: string, patch: Partial<PlanTables[K]>): Promise<void>;
  remove(table: TableName, ids: string[]): Promise<void>;
  /** Bulk-insert a whole plan's rows (used for demo data and imports). */
  importPlanData(planId: string, data: PlanData): Promise<void>;

  listDevotionals(): Promise<Devotional[]>;

  /** Who can create and change planning content right now (trial, subscription, grant). */
  getEntitlement(profile: Profile): Promise<Entitlement>;
  getBillingPlans(): Promise<BillingPlan[]>;
  /** Whether real checkout is available (Supabase + Stripe configured). */
  billingEnabled: boolean;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
}

export class BackendError extends Error {}
