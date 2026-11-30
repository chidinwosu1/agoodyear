import { DEFAULT_CATEGORIES } from "@/content/planner";
import { makeRow } from "./defaults";
import type { LifeCategory } from "./types";

/** The planner's three life areas and their sub-categories. */
export function seedCategories(planId: string): LifeCategory[] {
  const rows: LifeCategory[] = [];
  DEFAULT_CATEGORIES.forEach((top, i) => {
    const parent = makeRow("life_categories", planId, { name: top.name, description: top.description, is_custom: false, sort_order: i });
    rows.push(parent);
    top.children.forEach((name, j) => rows.push(makeRow("life_categories", planId, { name, parent_id: parent.id, is_custom: false, sort_order: j })));
  });
  return rows;
}
