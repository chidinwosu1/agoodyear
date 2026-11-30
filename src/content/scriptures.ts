// Scripture excerpts exactly as quoted in The Good Year planner (KJV, public domain).
export interface ScriptureEntry {
  reference: string;
  text: string;
  translation: "KJV";
  tags: string[];
}

export const PLANNER_SCRIPTURES: ScriptureEntry[] = [
  { reference: "Ephesians 2:10", text: "For we are his workmanship, created in Christ Jesus unto good works.", translation: "KJV", tags: ["purpose", "identity"] },
  { reference: "Psalm 37:23", text: "The steps of a good man are ordered by the LORD.", translation: "KJV", tags: ["guidance", "reflection"] },
  { reference: "Proverbs 16:3", text: "Commit thy works unto the LORD, and thy thoughts shall be established.", translation: "KJV", tags: ["planning", "work"] },
  { reference: "Psalm 32:8", text: "I will instruct thee and teach thee in the way which thou shalt go.", translation: "KJV", tags: ["guidance", "relationships"] },
  { reference: "Ecclesiastes 3:1", text: "To every thing there is a season, and a time to every purpose under the heaven.", translation: "KJV", tags: ["seasons", "career", "priorities"] },
  { reference: "Proverbs 3:5", text: "Trust in the LORD with all thine heart.", translation: "KJV", tags: ["trust", "priorities"] },
  { reference: "Proverbs 3:6", text: "In all thy ways acknowledge him, and he shall direct thy paths.", translation: "KJV", tags: ["guidance", "focus"] },
  { reference: "Proverbs 19:21", text: "The counsel of the LORD, that shall stand.", translation: "KJV", tags: ["accountability", "counsel"] },
  { reference: "Philippians 4:13", text: "I can do all things through Christ which strengtheneth me.", translation: "KJV", tags: ["strength", "health"] },
  { reference: "Galatians 6:9", text: "Let us not be weary in well doing.", translation: "KJV", tags: ["perseverance", "reflection"] },
  { reference: "Matthew 19:26", text: "With God all things are possible.", translation: "KJV", tags: ["faith", "vision"] },
  { reference: "Habakkuk 2:2", text: "Write the vision, and make it plain upon tables.", translation: "KJV", tags: ["vision", "planning"] },
  { reference: "Matthew 6:33", text: "Seek ye first the kingdom of God, and his righteousness.", translation: "KJV", tags: ["priorities", "spiritual"] },
  { reference: "1 Corinthians 15:58", text: "Be ye steadfast, unmoveable, always abounding in the work of the Lord.", translation: "KJV", tags: ["perseverance", "work"] },
  { reference: "Psalm 138:8", text: "The LORD will perfect that which concerneth me.", translation: "KJV", tags: ["trust", "growth"] },
  { reference: "Psalm 37:4", text: "Delight thyself also in the LORD; and he shall give thee the desires of thine heart.", translation: "KJV", tags: ["desires", "wishlist"] },
];

/** The planner rotates week-page verses; we mirror its order for weekly suggestions. */
export const WEEKLY_ROTATION = [
  "Matthew 6:33", "1 Corinthians 15:58", "Psalm 138:8", "Psalm 37:4", "Ephesians 2:10",
  "Ecclesiastes 3:1", "Proverbs 3:5", "Proverbs 3:6", "Proverbs 19:21", "Philippians 4:13",
];

/** Monthly focus verses in the planner alternate between these two. */
export function suggestedMonthlyScripture(month: number): ScriptureEntry {
  const ref = month % 2 === 1 ? "Matthew 19:26" : "Proverbs 16:3";
  return findScripture(ref)!;
}

export function suggestedWeeklyScripture(weekIndexInYear: number): ScriptureEntry {
  return findScripture(WEEKLY_ROTATION[((weekIndexInYear % WEEKLY_ROTATION.length) + WEEKLY_ROTATION.length) % WEEKLY_ROTATION.length])!;
}

export function findScripture(reference: string): ScriptureEntry | undefined {
  return PLANNER_SCRIPTURES.find((s) => s.reference.toLowerCase() === reference.trim().toLowerCase());
}
