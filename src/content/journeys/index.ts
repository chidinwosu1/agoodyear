import { faithJourney } from "./faith";
import { purposeJourney } from "./purpose";
import type { InspirationItem, InspirationSlot, JourneyContent, JourneyId } from "./types";

export const JOURNEYS: Record<JourneyId, JourneyContent> = { faith: faithJourney, purpose: purposeJourney };
export const JOURNEY_LIST: JourneyContent[] = [faithJourney, purposeJourney];
export const DEFAULT_JOURNEY: JourneyId = "faith";

export function getJourney(id: string | null | undefined): JourneyContent {
  return JOURNEYS[(id as JourneyId) ?? DEFAULT_JOURNEY] ?? JOURNEYS[DEFAULT_JOURNEY];
}

export function slotInspiration(j: JourneyContent, slot: InspirationSlot): InspirationItem {
  return j.inspiration[j.slots[slot]] ?? j.inspiration[0];
}

export function weeklyInspiration(j: JourneyContent, weekIndex: number): InspirationItem {
  if (j.weekly) return j.weekly(weekIndex);
  const n = j.inspiration.length;
  return j.inspiration[((weekIndex % n) + n) % n];
}

export function monthlyInspiration(j: JourneyContent, month: number): InspirationItem {
  if (j.monthly) return j.monthly(month);
  return j.inspiration[(month * 5) % j.inspiration.length];
}

export function promptLabel(j: JourneyContent, key: string, fallback: string): string {
  return j.promptLabels[key] ?? fallback;
}

export type { InspirationItem, InspirationSlot, JourneyContent, JourneyId, GuidedExercise as GuidedExerciseLike } from "./types";
export { CORE_VALUES } from "./purpose";

/** Relabel shared prompts (same keys, so answers are kept across journeys). */
export function relabel<T extends { key: string; label: string }>(j: JourneyContent, prompts: T[]): T[] {
  return prompts.map((p) => ({ ...p, label: j.promptLabels[p.key] ?? p.label }));
}
