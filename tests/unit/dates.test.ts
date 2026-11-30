import { describe, expect, it } from "vitest";
import { monthGrid, startOfWeek, todayInZone, weekForDate, weeksOfMonth } from "@/lib/dates";

describe("weeksOfMonth", () => {
  it("assigns every Monday–Sunday week to exactly one month for any year", () => {
    for (const year of [2026, 2027, 2028, 2031]) {
      const all = Array.from({ length: 12 }, (_, i) => weeksOfMonth(year, i + 1)).flat();
      const starts = all.map((w) => w.start);
      expect(new Set(starts).size).toBe(starts.length);
      for (let i = 1; i < all.length; i++) {
        const prev = new Date(all[i - 1].start);
        const cur = new Date(all[i].start);
        expect(Math.round((cur.getTime() - prev.getTime()) / 86400000)).toBe(7);
      }
      for (const m of Array.from({ length: 12 }, (_, i) => i + 1)) expect(weeksOfMonth(year, m).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("January 2027 starts on Friday, so its first planning week begins Monday Jan 4", () => {
    const jan = weeksOfMonth(2027, 1);
    expect(jan[0].start).toBe("2027-01-04");
    expect(weekForDate("2027-01-01").month).toBe(12); // belongs to Dec 2026's last week
  });

  it("weeks start on Monday", () => {
    expect(startOfWeek("2027-02-10")).toBe("2027-02-08");
    expect(monthGrid(2027, 1)[0]).toBe("2026-12-28");
  });

  it("computes today in the user's time zone", () => {
    const instant = new Date("2027-01-01T03:00:00Z");
    expect(todayInZone("America/Los_Angeles", instant)).toBe("2026-12-31");
    expect(todayInZone("Africa/Lagos", instant)).toBe("2027-01-01");
  });
});
