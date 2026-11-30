import type { Devotional } from "@/lib/backend";

/**
 * Devotional library registry.
 *
 * IMPORTANT: Only add the author's original, approved manuscripts here (or in the `devotionals` table).
 * Do not generate or paraphrase devotional content and attribute it to the author. See docs/CONTENT.md.
 *
 * Example entry:
 * {
 *   id: "begin-with-god-day-1",
 *   slug: "begin-with-god-day-1",
 *   title: "Day 1 — …",
 *   author: "…",
 *   book: "Begin with God",
 *   scripture_ref: "Matthew 6:33",
 *   body: "…original manuscript text…",
 * }
 */
export const BUNDLED_DEVOTIONALS: Devotional[] = [];
