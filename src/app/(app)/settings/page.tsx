"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, LogOut, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { getBackend, isSupabaseConfigured } from "@/lib/backend";
import { detectTimeZone } from "@/lib/dates";
import { REMINDER_LABELS } from "@/lib/reminders";
import { JOURNEY_LIST, getJourney } from "@/content/journeys";
import { BillingCard } from "@/components/billing";
import type { ReminderKind } from "@/lib/types";
import { AutoField, Badge, Button, Card, Check, cx, LinkButton, Modal, PageHeader, SectionTitle, SelectField } from "@/components/ui";

const ZONES = ["UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "America/Toronto", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin", "Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"];

export default function SettingsPage() {
  const profile = useStore((s) => s.profile)!;
  const user = useStore((s) => s.user)!;
  const plans = useStore((s) => s.plans);
  const plan = useStore((s) => s.plan)!;
  const { updateProfile, switchPlan, signOut, deleteAccount, deletePlan, createPlan, toast } = useStore.getState();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const [demoYear, setDemoYear] = useState(String(new Date().getFullYear()));
  const zones = [...new Set([detectTimeZone(), profile.timezone, ...ZONES])];
  const prefs = profile.reminder_prefs ?? {};

  async function exportData() {
    const be = getBackend();
    const all = [];
    for (const p of plans) all.push({ plan: p, data: await be.loadPlan(p.id) });
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), app: "The Good Year", version: 1, profile, plans: all }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `the-good-year-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Your data was exported.", "success");
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Settings" title="Your settings" subtitle="Make the planner yours. Everything is private to your account." />

      <Card>
        <SectionTitle>Profile</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-3">
          <AutoField label="First name" value={profile.first_name} onSave={(v) => updateProfile({ first_name: v.trim() || null })} />
          <SelectField label="Time zone" hint="Used for “today”, reminders, and scheduling." value={profile.timezone} onChange={(v) => updateProfile({ timezone: v || "UTC" })} options={zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))} />
          <SelectField label="Appearance" value={profile.color_mode} onChange={(v) => updateProfile({ color_mode: (v || "system") as typeof profile.color_mode })} options={[{ value: "system", label: "Match my device" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
        </div>
      </Card>

      <Card id="billing">
        <SectionTitle>Plan & billing</SectionTitle>
        <BillingCard />
      </Card>

      <Card id="journey">
        <SectionTitle>Your guided journey</SectionTitle>
        <p className="mb-4 text-sm text-muted">Both journeys use the same planner. Switching changes the reflection questions, wording and inspiration. Your goals, activities and history stay exactly as they are.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {JOURNEY_LIST.map((j) => {
            const on = getJourney(profile.journey).id === j.id;
            return (
              <button key={j.id} type="button" aria-pressed={on} onClick={() => { if (!on) { void updateProfile({ journey: j.id }); toast(`Switched to ${j.name}.`, "success"); } }}
                className={cx("rounded-xl border-2 p-4 text-left transition", on ? "border-ink bg-surface" : "border-line hover:border-gold")}>
                <span className="display block text-lg">{j.name} {on && <Badge tone="gold">Current</Badge>}</span>
                <span className="text-sm font-semibold text-gold-ink">{j.subtitle}</span>
                <span className="mt-1 block text-sm text-muted">{j.description}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card id="reminders">
        <SectionTitle>Gentle reminders</SectionTitle>
        <p className="mb-4 text-sm text-muted">In-app reminders appear under the bell. They're encouraging, never guilt-based — turn any of them off at any time.</p>
        <ul className="divide-y divide-line">
          {(Object.keys(REMINDER_LABELS) as ReminderKind[]).map((k) => {
            const cur = prefs[k] ?? { enabled: true };
            return (
              <li key={k} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <Check checked={cur.enabled !== false} onChange={(v) => updateProfile({ reminder_prefs: { ...prefs, [k]: { ...cur, enabled: v } } })} label={REMINDER_LABELS[k].label} />
                {REMINDER_LABELS[k].hasLead && cur.enabled !== false && (
                  <label className="flex items-center gap-2 text-sm text-muted">
                    Remind me
                    <select className="rounded-lg border border-line bg-surface px-2 py-1" value={cur.lead_days ?? (k === "deadlines" ? 7 : k === "checkins" ? 2 : 1)} onChange={(e) => updateProfile({ reminder_prefs: { ...prefs, [k]: { ...cur, lead_days: Number(e.target.value) } } })}>
                      {[0, 1, 2, 3, 7, 14].map((d) => <option key={d} value={d}>{d === 0 ? "same day" : `${d} day${d > 1 ? "s" : ""} ahead`}</option>)}
                    </select>
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <SectionTitle>Your years</SectionTitle>
        <ul className="divide-y divide-line">
          {plans.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div><span className="display text-2xl">{p.year}</span> {p.id === plan.id && <Badge tone="gold">Current</Badge>} {p.word_of_year && <span className="text-sm text-muted">· {p.word_of_year}</span>}</div>
              <div className="flex gap-2">
                {p.id !== plan.id && <Button size="sm" onClick={() => switchPlan(p.id).then(() => router.push("/"))}>Open</Button>}
                <Button size="sm" variant="danger" onClick={() => { if (confirm(`Delete your entire ${p.year} plan? This permanently removes its wishlist, goals, activities and reflections.`)) void deletePlan(p.id); }}><Trash2 size={14} /> Delete</Button>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <LinkButton href="/onboarding?new=1" variant="primary">Start a new year</LinkButton>
          <div className="flex items-end gap-2">
            <div><label htmlFor="demo-year" className="mb-1 block text-xs text-muted">Sample-data year</label><input id="demo-year" type="number" className="field w-28 !py-2" value={demoYear} onChange={(e) => setDemoYear(e.target.value)} /></div>
            <Button onClick={async () => { const y = Number(demoYear); if (plans.some((p) => p.year === y)) return toast(`You already have a ${y} plan.`, "error"); const p = await createPlan(y, { demo: true }); if (p) router.push("/"); }}>Add a sample year</Button>
          </div>
        </div>
      </Card>

      <Card id="data">
        <SectionTitle>Your data & privacy</SectionTitle>
        <p className="text-sm">
          {isSupabaseConfigured
            ? "Your plan is stored securely in your account. Row-level security ensures only you can read or change it."
            : "Demo mode: your account and plan are stored only in this browser. Clearing site data will remove them — export regularly, or connect Supabase for real accounts."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={exportData}><Download size={16} /> Export all my data (JSON)</Button>
          <Button variant="ghost" onClick={() => window.print()}>Print this page</Button>
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <Check checked={profile.ai_consent} onChange={(v) => updateProfile({ ai_consent: v })} label="Allow optional AI suggestions to use my goals (never my journal or prayers without asking)" />
          <p className="mt-1 text-xs text-muted">Currently all planning suggestions run privately on your device, so nothing is sent anywhere. This preference is saved for future AI features.</p>
        </div>
      </Card>

      <Card>
        <SectionTitle>Account</SectionTitle>
        <p className="text-sm text-muted">Signed in as <strong className="text-ink">{user.email}</strong></p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={async () => { await signOut(); router.replace("/login"); }}><LogOut size={16} /> Sign out</Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete my account and data</Button>
        </div>
      </Card>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete your account?"
        footer={<><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep my account</Button><Button variant="danger" disabled={typed !== "DELETE"} onClick={async () => { try { await deleteAccount(); router.replace("/login"); } catch (e) { toast(e instanceof Error ? e.message : "Couldn't delete account.", "error"); } }}>Permanently delete</Button></>}>
        <p className="text-sm">This permanently deletes your account and every plan, goal, prayer and reflection. Consider exporting your data first. This can't be undone.</p>
        <label htmlFor="typed" className="mt-4 block text-sm font-medium">Type DELETE to confirm</label>
        <input id="typed" className="field mt-1" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      </Modal>
    </div>
  );
}
