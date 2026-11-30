/**
 * A guided journey is pure content + terminology layered on the shared planning engine.
 * Nothing in the data model depends on which journey is active, so users can switch freely.
 * To add a journey: create a file like faith.ts, export a JourneyContent, and register it in index.ts.
 */
export type JourneyId = "faith" | "purpose";

export interface InspirationItem {
  text: string;
  /** Scripture reference, or null for the app's own original statements (never attributed to a person). */
  source: string | null;
}

export interface GuidedExercise {
  id: string;
  title: string;
  summary: string;
  prompts: { key: string; label: string }[];
}

export type InspirationSlot =
  | "wishlist" | "focus" | "plan" | "circle" | "reflect-weekly" | "reflect-annual" | "goals" | "calendar";

export interface JourneyContent {
  id: JourneyId;
  name: string;           // "The Faith Journey"
  subtitle: string;       // "Begin with God"
  short: string;          // nav label: "Faith"
  description: string;    // one sentence for the chooser
  principles: string[];   // footer: FAITH / INTENTION / ACTION / GROWTH
  motto: string;          // "Dream · Plan · Pray · Achieve"
  terms: {
    sectionTitle: string;
    sectionSubtitle: string;
    journal: string;            // "Prayer journal"
    journalNew: string;         // "New prayer"
    journalPlaceholder: string;
    journalItem: string;        // "prayer"
    answered: string;           // "Answered prayer"
    answeredPlural: string;
    answeredHow: string;
    inspiration: string;        // "Scripture"
    inspirationOfYear: string;  // "Scripture of the year"
    inspirationOfMonth: string; // "Scripture of the month"
    inspirationOfWeek: string;  // "This week's Scripture"
    monthlyCommitment: string;  // "Monthly prayer"
    monthlyCommitmentPlaceholder: string;
    goalInspirationCard: string;  // "Scripture & prayer"
    goalAffirmation: string;    // "Personal prayer or affirmation"
    goalJournalList: string;    // "Prayers for this goal"
    growthGoals: string;        // "Spiritual growth"
    growthGoalsIntro: string;
    reflectionTab: string;      // "Scripture" tab name for the reflection-on-inspiration tab
    reflectionQuestion: string; // "What is God saying to you through this verse?"
    reminderTitle: string;
    reminderDetail: string;
    showReference: boolean;     // show "· KJV"
  };
  /** Overrides for shared reflection prompt labels, keyed by prompt key. */
  promptLabels: Record<string, string>;
  inspiration: InspirationItem[];
  /** One fixed item per page slot (index into `inspiration`). */
  slots: Record<InspirationSlot, number>;
  onboarding: {
    welcomeTitle: string;
    welcomeBody: string;
    visionTitle: string;
    visionHint: string;
    inspirationTitle: string;
    inspirationHint: string;
    askValues: boolean;
  };
  exercises: GuidedExercise[];
  /** Brainstorm prompt overrides per life area name. */
  brainstorm?: Record<string, string[]>;
  /** Optional custom rotations (e.g. the planner's own weekly/monthly verse order). */
  weekly?: (weekIndex: number) => InspirationItem;
  monthly?: (month: number) => InspirationItem;
  /** Whether the devotional library is part of this journey. */
  devotionals: boolean;
}
