import type { ISODate, RecurringActivity } from "./types";
import { addDays, parseISO } from "./dates";

/** Dates (inclusive) on which a recurring activity occurs within [from, to]. */
export function occurrences(r: Pick<RecurringActivity, "frequency" | "weekdays" | "start_date" | "end_date" | "skipped">, from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  const start = r.start_date > from ? r.start_date : from;
  const end = r.end_date && r.end_date < to ? r.end_date : to;
  if (start > end) return out;
  const startDay = parseISO(r.start_date).getDate();
  const startDow = parseISO(r.start_date).getDay();
  const days = r.weekdays.length ? r.weekdays : [startDow];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const date = parseISO(d);
    let hit = false;
    if (r.frequency === "daily") hit = true;
    else if (r.frequency === "weekly") hit = days.includes(date.getDay());
    else if (r.frequency === "monthly") {
      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      hit = date.getDate() === Math.min(startDay, lastDay);
    }
    if (hit && !r.skipped.includes(d)) out.push(d);
  }
  return out;
}

export function toggleCompletion(r: RecurringActivity, date: ISODate): ISODate[] {
  return r.completions.includes(date) ? r.completions.filter((d) => d !== date) : [...r.completions, date].sort();
}
