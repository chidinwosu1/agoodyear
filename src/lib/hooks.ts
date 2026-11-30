"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "./store";
import { todayInZone } from "./dates";
import type { Goal } from "./types";

/** Today's date in the user's chosen time zone; refreshes at most each minute. */
export function useToday(): string {
  const tz = useStore((s) => s.profile?.timezone);
  const [today, setToday] = useState(() => todayInZone(tz));
  useEffect(() => {
    setToday(todayInZone(tz));
    const t = setInterval(() => setToday(todayInZone(tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);
  return today;
}

/** The month the dashboard should focus on: the current month during the plan year, otherwise January/December. */
export function useFocusMonth(): number {
  const today = useToday();
  const year = useStore((s) => s.plan?.year ?? new Date().getFullYear());
  const y = Number(today.slice(0, 4));
  if (y < year) return 1;
  if (y > year) return 12;
  return Number(today.slice(5, 7));
}

export function useGoalsById(): Map<string, Goal> {
  const goals = useStore((s) => s.data.goals);
  return useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
}

export function useCategoryName() {
  const cats = useStore((s) => s.data.life_categories);
  return useMemo(() => {
    const map = new Map(cats.map((c) => [c.id, c]));
    return (id: string | null | undefined) => {
      if (!id) return null;
      const c = map.get(id);
      if (!c) return null;
      const parent = c.parent_id ? map.get(c.parent_id) : null;
      return parent ? `${parent.name} · ${c.name}` : c.name;
    };
  }, [cats]);
}

/** Top-level category (Spiritual / Physical / Relational / Financial / Career / custom) for a category id. */
export function useTopCategory() {
  const cats = useStore((s) => s.data.life_categories);
  return useMemo(() => {
    const map = new Map(cats.map((c) => [c.id, c]));
    return (id: string | null | undefined) => {
      let c = id ? map.get(id) : undefined;
      while (c?.parent_id) c = map.get(c.parent_id);
      return c ?? null;
    };
  }, [cats]);
}

import { getJourney, type JourneyContent } from "@/content/journeys";

/** The user's active guided journey (content and terminology). Switching never changes data. */
export function useJourney(): JourneyContent {
  const id = useStore((s) => s.profile?.journey);
  return getJourney(id);
}
