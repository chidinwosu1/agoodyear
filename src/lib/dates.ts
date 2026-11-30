import type { ISODate } from "./types";

/** Parse YYYY-MM-DD as a local calendar date (never shifted by UTC). */
export function parseISO(d: ISODate): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}

export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(d: ISODate, n: number): ISODate {
  const x = parseISO(d);
  x.setDate(x.getDate() + n);
  return toISO(x);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86_400_000);
}

/** Today's calendar date in the given IANA time zone. */
export function todayInZone(timeZone?: string, now: Date = new Date()): ISODate {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return toISO(now);
  }
}

export function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function monthOf(d: ISODate): { year: number; month: number } {
  const [y, m] = d.split("-").map(Number);
  return { year: y, month: m };
}

/** Monday of the week containing d. Weeks run Monday–Sunday, as in the planner. */
export function startOfWeek(d: ISODate): ISODate {
  const x = parseISO(d);
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - dow);
  return toISO(x);
}

export interface WeekInfo {
  index: number; // 1-based within the month
  start: ISODate; // Monday
  end: ISODate; // Sunday
  month: number;
  year: number;
}

/**
 * Planning weeks for a month. A Monday–Sunday week belongs to the month that contains its Thursday,
 * so every week belongs to exactly one month (4 or 5 per month).
 */
export function weeksOfMonth(year: number, month: number): WeekInfo[] {
  const first = new Date(year, month - 1, 1);
  const offsetToThu = (4 - first.getDay() + 7) % 7; // getDay: Thu = 4
  const firstThu = new Date(year, month - 1, 1 + offsetToThu);
  const weeks: WeekInfo[] = [];
  const cursor = new Date(firstThu);
  cursor.setDate(cursor.getDate() - 3); // back to Monday
  let i = 1;
  while (true) {
    const thu = new Date(cursor);
    thu.setDate(thu.getDate() + 3);
    if (thu.getMonth() !== month - 1) break;
    const end = new Date(cursor);
    end.setDate(end.getDate() + 6);
    weeks.push({ index: i++, start: toISO(cursor), end: toISO(end), month, year });
    cursor.setDate(cursor.getDate() + 7);
  }
  return weeks;
}

export function weekForDate(d: ISODate): WeekInfo {
  const monday = startOfWeek(d);
  const thu = addDays(monday, 3);
  const { year, month } = monthOf(thu);
  return weeksOfMonth(year, month).find((w) => w.start === monday)!;
}

/** 6×7 grid of dates for a month view, Monday-first. */
export function monthGrid(year: number, month: number): ISODate[] {
  const start = startOfWeek(toISO(new Date(year, month - 1, 1)));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function inRange(d: ISODate | null | undefined, start: ISODate, end: ISODate): boolean {
  return !!d && d >= start && d <= end;
}

export function quarterOf(month: number): 1 | 2 | 3 | 4 {
  return (Math.floor((month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

export function formatDate(d: ISODate | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  if (!d) return "";
  return parseISO(d).toLocaleDateString(undefined, opts);
}

export function lastDayOfMonth(year: number, month: number): ISODate {
  return toISO(new Date(year, month, 0));
}
