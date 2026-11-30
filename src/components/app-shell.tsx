"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Bell, BookHeart, CalendarDays, CheckCircle2, Cloud, Ellipsis, Home, Map, NotebookPen, Settings, Sparkles, Target } from "lucide-react";
import { useStore } from "@/lib/store";
import { computeReminders } from "@/lib/reminders";
import { useToday } from "@/lib/hooks";
import { cx, IconButton, Skeleton } from "./ui";
import { isSupabaseConfigured } from "@/lib/backend";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/wishlist", label: "Wishlist", icon: Sparkles },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/plan", label: "Annual Plan", icon: Map },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/faith", label: "Faith", icon: BookHeart },
  { href: "/reflections", label: "Reflections", icon: NotebookPen },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function Logo({ compact }: { compact?: boolean }) {
  const year = useStore((s) => s.plan?.year);
  return (
    <Link href="/" className="group inline-flex flex-col leading-none" aria-label="The Good Year — home">
      <span className="font-script text-[2.1rem] text-ink">The Good Year</span>
      {!compact && <span className="eyebrow mt-0.5 !text-[0.62rem] !tracking-[0.24em] text-gold-ink">Begin with God{year ? ` · ${year}` : ""}</span>}
    </Link>
  );
}

function SaveIndicator() {
  const pending = useStore((s) => s.pending);
  const last = useStore((s) => s.lastSavedAt);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted" aria-live="polite">
      {pending > 0 ? (<><Cloud size={14} className="animate-pulse" /> Saving…</>) : last ? (<><CheckCircle2 size={14} className="text-sage" /> Saved</>) : null}
    </span>
  );
}

function Reminders() {
  const data = useStore((s) => s.data);
  const prefs = useStore((s) => s.profile?.reminder_prefs ?? {});
  const year = useStore((s) => s.plan?.year ?? 0);
  const insert = useStore((s) => s.insert);
  const today = useToday();
  const [open, setOpen] = useState(false);
  const reminders = useMemo(() => computeReminders(data, prefs, today, year), [data, prefs, today, year]);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="relative">
      <IconButton label={`Reminders (${reminders.length})`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Bell size={18} />
        {reminders.length > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-ink" aria-hidden />}
      </IconButton>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-2 shadow-card">
          <p className="eyebrow px-3 pt-2">Gentle reminders</p>
          {reminders.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">You're all caught up. Enjoy the peace.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {reminders.map((r) => (
                <li key={r.key} className="flex items-start gap-2 rounded-xl px-3 py-2 hover:bg-surface-2">
                  <Link href={r.href} className="flex-1">
                    <span className="block text-sm font-medium">{r.title}</span>
                    {r.detail && <span className="block text-xs text-muted">{r.detail}</span>}
                  </Link>
                  <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => insert("notifications", { key: r.key, kind: r.kind, dismissed_at: new Date().toISOString() })}>Dismiss</button>
                </li>
              ))}
            </ul>
          )}
          <Link href="/settings#reminders" className="block px-3 py-2 text-xs text-gold-ink hover:underline">Reminder settings</Link>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const phase = useStore((s) => s.phase);
  const fatal = useStore((s) => s.fatal);
  const router = useRouter();
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);

  useEffect(() => {
    if (phase === "signed_out") router.replace("/login");
    if (phase === "needs_plan") router.replace("/onboarding");
  }, [phase, router]);

  if (phase === "error") {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="display text-3xl">We couldn't load your year</p>
        <p className="mt-2 text-muted">{fatal}</p>
        <button className="mt-4 underline" onClick={() => location.reload()}>Try again</button>
      </div>
    );
  }

  if (phase !== "ready") {
    return (
      <div className="mx-auto max-w-5xl p-6" aria-busy="true" aria-label="Loading your year">
        <Skeleton className="mb-6 h-12 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" />
        </div>
        <Skeleton className="mt-4 h-64" />
      </div>
    );
  }

  const mobilePrimary = NAV.slice(0, 5);
  const mobileMore = [...NAV.slice(5), { href: "/settings", label: "Settings", icon: Settings }];

  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/60 px-4 py-6 lg:flex">
        <div className="px-2"><Logo /></div>
        <nav aria-label="Primary" className="mt-8 flex flex-1 flex-col gap-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(pathname, n.href) ? "page" : undefined}
              className={cx("flex items-center gap-3 rounded-full px-4 py-2.5 text-[0.95rem] transition", isActive(pathname, n.href) ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-ink")}>
              <n.icon size={18} aria-hidden /> {n.label}
            </Link>
          ))}
        </nav>
        <Link href="/settings" aria-current={isActive(pathname, "/settings") ? "page" : undefined} className={cx("flex items-center gap-3 rounded-full px-4 py-2.5 text-sm", isActive(pathname, "/settings") ? "bg-ink text-bg" : "text-muted hover:bg-surface-2")}>
          <Settings size={18} aria-hidden /> Settings
        </Link>
        <p className="mt-4 px-4 text-[0.68rem] tracking-[0.18em] text-muted">FAITH · INTENTION · ACTION · GROWTH</p>
      </aside>

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-bg/85 px-4 py-2 backdrop-blur sm:px-6 lg:justify-end">
          <div className="lg:hidden"><Logo compact /></div>
          <div className="flex items-center gap-2">
            {!isSupabaseConfigured && <Link href="/settings#data" className="hidden rounded-full bg-gold-soft px-2.5 py-1 text-xs text-gold-ink sm:inline">Demo mode · saved in this browser</Link>}
            <SaveIndicator />
            <Reminders />
          </div>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Primary" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-6">
          {mobilePrimary.map((n) => (
            <li key={n.href}>
              <Link href={n.href} aria-current={isActive(pathname, n.href) ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.68rem]", isActive(pathname, n.href) ? "text-gold-ink" : "text-muted")}>
                <n.icon size={20} aria-hidden /> {n.label === "Annual Plan" ? "Plan" : n.label}
              </Link>
            </li>
          ))}
          <li className="relative">
            <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className={cx("flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[0.68rem]", mobileMore.some((n) => isActive(pathname, n.href)) ? "text-gold-ink" : "text-muted")}>
              <Ellipsis size={20} aria-hidden /> More
            </button>
            {more && (
              <ul className="absolute bottom-full right-2 mb-2 w-48 rounded-2xl border border-line bg-surface p-2 shadow-card">
                {mobileMore.map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-surface-2"><n.icon size={18} aria-hidden /> {n.label}</Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        </ul>
      </nav>
    </div>
  );
}
