import { describe, expect, it } from "vitest";
import { JOURNEY_LIST, getJourney, monthlyInspiration, relabel, slotInspiration, weeklyInspiration } from "@/content/journeys";
import { PLANNER_SCRIPTURES } from "@/content/scriptures";
import { REFLECTION_PROMPTS } from "@/content/planner";

describe("journey framework", () => {
  it("every journey satisfies the content contract", () => {
    for (const j of JOURNEY_LIST) {
      expect(j.inspiration.length).toBeGreaterThan(5);
      for (const [slot, i] of Object.entries(j.slots)) {
        expect(i, `${j.id}.${slot}`).toBeGreaterThanOrEqual(0);
        expect(i, `${j.id}.${slot}`).toBeLessThan(j.inspiration.length);
        expect(slotInspiration(j, slot as never).text).toBeTruthy();
      }
      expect(j.exercises.length).toBeGreaterThan(0);
      expect(new Set(j.exercises.map((e) => e.id)).size).toBe(j.exercises.length);
      for (const e of j.exercises) expect(new Set(e.prompts.map((p) => p.key)).size).toBe(e.prompts.length);
      for (let w = 0; w < 60; w++) expect(weeklyInspiration(j, w).text).toBeTruthy();
      for (let m = 1; m <= 12; m++) expect(monthlyInspiration(j, m).text).toBeTruthy();
    }
  });

  it("the faith journey uses only the planner's KJV verses", () => {
    const faith = getJourney("faith");
    expect(faith.inspiration.map((i) => i.source)).toEqual(PLANNER_SCRIPTURES.map((s) => s.reference));
    expect(monthlyInspiration(faith, 1).source).toBe("Matthew 19:26");
  });

  it("the purpose journey never attributes its statements to a person", () => {
    expect(getJourney("purpose").inspiration.every((i) => i.source === null)).toBe(true);
  });

  it("unknown or missing journeys fall back to the default", () => {
    expect(getJourney(undefined).id).toBe("faith");
    expect(getJourney("not-a-journey").id).toBe("faith");
  });

  it("relabeling keeps prompt keys, so answers survive a journey switch", () => {
    const purpose = relabel(getJourney("purpose"), REFLECTION_PROMPTS);
    expect(purpose.map((p) => p.key)).toEqual(REFLECTION_PROMPTS.map((p) => p.key));
    expect(purpose.find((p) => p.key === "spiritual")!.label).toBe("Where did I live my values?");
  });
});
