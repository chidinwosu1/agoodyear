"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Bell, BookHeart, CalendarDays, Compass, CheckCircle2, Cloud, Ellipsis, Home, Map, NotebookPen, Settings, Sparkles, Target } from "lucide-react";
import { useStore } from "@/lib/store";
import { computeReminders } from "@/lib/reminders";
import { useFocusMonth, useJourney, useToday } from "@/lib/hooks";
import { cx, IconButton, Skeleton } from "./ui";
import { isSupabaseConfigured } from "@/lib/backend";
import { TrialBanner } from "./billing";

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

/** The cover's brush-script lockup, painted on the cover artwork. */
export function Logo({ compact }: { compact?: boolean }) {
  const year = useStore((s) => s.plan?.year);
  if (compact) {
    return (
      <Link href="/" aria-label="The Good Year — home" className="block overflow-hidden rounded-lg">
        <img src="/brand/logo-title.webp" alt="The Good Year" className="h-11 w-auto" />
      </Link>
    );
  }
  return (
    <Link href="/" aria-label="The Good Year — home" className="block overflow-hidden rounded-xl">
      <img src="/brand/logo-lockup.webp" alt="The Good Year — Faith & Purpose Planner" className="block w-full" />
      <span className="paint-2 flex items-center justify-center gap-2 px-3 py-1.5 text-[0.7rem] font-bold tracking-[0.3em] text-white">
        <span className="h-px w-6 bg-white/80" aria-hidden />{year ?? ""}<span className="h-px w-6 bg-white/80" aria-hidden />
      </span>
    </Link>
  );
}

/** One paint color per month, cycling through the cover palette. */
export const MONTH_ACCENTS = ["--paint-blue", "--paint-magenta", "--paint-orange", "--paint-violet", "--paint-teal", "--paint-red"];
export function railStyle(month: number): CSSProperties {
  const at = (k: number) => `var(${MONTH_ACCENTS[(month - 1 + k) % MONTH_ACCENTS.length]})`;
  return { ["--rail" as string]: at(0), ["--tick1" as string]: at(1), ["--tick2" as string]: at(2), ["--tick3" as string]: at(3) };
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
  const journey = useJourney();
  const reminders = useMemo(() => computeReminders(data, prefs, today, year, journey.terms), [data, prefs, today, year, journey]);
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
  const focusMonth = useFocusMonth();
  const journey = useJourney();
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

  const nav = NAV.map((n) => (n.href === "/faith" ? { ...n, label: journey.short, icon: journey.id === "faith" ? BookHeart : Compass } : n));
  const mobilePrimary = nav.slice(0, 5);
  const mobileMore = [...nav.slice(5), { href: "/settings", label: "Settings", icon: Settings }];

  return (
    <div className="lg:grid lg:grid-cols-[15.5rem_1fr]" style={railStyle(focusMonth)}>
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/60 px-4 py-6 lg:flex">
        <Logo />
        <nav aria-label="Primary" className="mt-8 flex flex-1 flex-col gap-1">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(pathname, n.href) ? "page" : undefined}
              className={cx("flex items-center gap-3 rounded-xl px-4 py-2.5 text-[0.95rem] font-medium transition", isActive(pathname, n.href) ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-ink")}>
              <n.icon size={18} aria-hidden /> {n.label}
            </Link>
          ))}
        </nav>
        <Link href="/settings" aria-current={isActive(pathname, "/settings") ? "page" : undefined} className={cx("flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium", isActive(pathname, "/settings") ? "bg-ink text-bg" : "text-muted hover:bg-surface-2")}>
          <Settings size={18} aria-hidden /> Settings
        </Link>
        <p className="mt-4 px-4 text-[0.66rem] font-bold tracking-[0.12em] text-label">{journey.principles.join(" / ").toUpperCase()}</p>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <div className="paint no-print h-2 w-full" aria-hidden />
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-bg/90 px-4 py-2 backdrop-blur sm:px-6 lg:justify-end">
          <div className="lg:hidden"><Logo compact /></div>
          <div className="flex items-center gap-2">
            {!isSupabaseConfigured && <Link href="/settings#data" className="hidden rounded-md bg-gold-soft px-2.5 py-1 text-xs font-medium text-gold-ink sm:inline">Demo mode · saved in this browser</Link>}
            <SaveIndicator />
            <Reminders />
          </div>
        </header>
        <TrialBanner />
        <div className="page-rail flex-1">
          <main id="main" className="mx-auto max-w-6xl px-5 pb-10 pt-7 sm:px-8">{children}</main>
          <footer className="no-print mx-auto flex max-w-6xl items-center justify-between border-t border-line px-5 py-4 text-[0.68rem] font-bold tracking-[0.12em] text-label sm:px-8">
            <span>{journey.principles.join(" / ").toUpperCase()}</span>
            <span className="hidden sm:inline">{journey.motto.toUpperCase()}</span>
          </footer>
        </div>
        <div className="paint no-print mb-[calc(3.5rem+env(safe-area-inset-bottom))] h-2 w-full lg:mb-0" aria-hidden />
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
