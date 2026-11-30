// Methodology content adapted from The Good Year planner.

export const PRINCIPLES = ["Faith", "Intention", "Action", "Growth"] as const;
export const TAGLINE = "Speak Life. Discover Purpose. Take Action.";
export const APP_NAME = "The Good Year";
export const APP_SUBTITLE = "Begin with God";

export const JOURNEY = [
  { step: "Dream", text: "Brainstorm everything you want to accomplish this year.", href: "/wishlist" },
  { step: "Organize", text: "Group your dreams into meaningful themes and areas of life.", href: "/goals?tab=themes" },
  { step: "Prioritize", text: "Decide what matters most and what can wait.", href: "/goals/focus" },
  { step: "Plan", text: "Map your goals to specific months throughout the year.", href: "/plan" },
  { step: "Execute", text: "Break monthly goals into weekly activities and daily tasks.", href: "/calendar" },
  { step: "Reflect & Grow", text: "Review progress, celebrate, and adjust your plans.", href: "/reflections" },
];

export const DEFAULT_CATEGORIES: { name: string; description: string; children: string[] }[] = [
  {
    name: "Spiritual",
    description: "Where do you want to grow closer to God this year?",
    children: ["Prayer and devotion", "Bible study", "Church and worship", "Serving others", "Spiritual disciplines"],
  },
  {
    name: "Physical",
    description: "Strength, health, rest and caring for the body God gave you.",
    children: ["Fitness", "Nutrition", "Rest and restoration", "Health checkups", "Emotional wellbeing"],
  },
  {
    name: "Relational",
    description: "Friendships, family, romance, mentors, community & meaningful connections.",
    children: ["Marriage and romance", "Family", "Friendships", "Community", "Mentorship"],
  },
  {
    name: "Financial",
    description: "Stewardship, saving, giving and financial peace.",
    children: ["Saving", "Debt freedom", "Giving", "Investing", "Income growth"],
  },
  {
    name: "Career",
    description: "Give yourself room to imagine what is possible professionally.",
    children: ["Career advancement", "Business and entrepreneurship", "Leadership", "Learning and skills", "Work-life balance"],
  },
];

export const BRAINSTORM_PROMPTS: Record<string, string[]> = {
  Spiritual: [
    "Where do you want to grow closer to God this year?",
    "What would a meaningful daily time with God look like?",
    "Is there a book of the Bible you want to study deeply?",
    "How would you like to serve in your church or community?",
    "What spiritual discipline would you like to practice — fasting, sabbath, journaling?",
  ],
  Physical: [
    "What would make you feel healthier and more rested by December?",
    "Is there a fitness milestone you'd love to reach?",
    "What change to how you eat would make the biggest difference?",
    "What does real rest look like for you?",
    "Which checkups or health habits have you been putting off?",
  ],
  Relational: [
    "Which relationships do you want to nurture?",
    "Who would you like to reconnect with?",
    "How do you want to show up for the people you love?",
    "What community would you like to be part of or serve?",
    "Who could mentor you — or whom could you mentor?",
  ],
  Financial: [
    "What would financial peace look like for you?",
    "How much would you love to have saved by December?",
    "Is there a debt you'd like to be free of?",
    "How would you like to give generously this year?",
    "What would you like to learn about investing or budgeting?",
  ],
  Career: [
    "What career milestone would make you proud?",
    "What skill would open a new door for you?",
    "Is there a business idea you keep returning to?",
    "What would healthy work-life balance look like?",
    "How do you want to lead or create impact?",
  ],
};

export const FOCUS_QUESTIONS: { key: string; label: string; hint: string }[] = [
  { key: "why", label: "Why does this matter?", hint: "What makes this goal important to you?" },
  { key: "require", label: "What will it require?", hint: "Time, resources, support, consistency…" },
  { key: "say_no", label: "What will I need to say no to?", hint: "What needs to move aside to make room?" },
  { key: "season", label: "Does this align with my current season?", hint: "To every thing there is a season." },
  { key: "if_not", label: "What happens if I do not accomplish this goal?", hint: "Be honest and gentle with yourself." },
  { key: "capacity", label: "Do I have the time and resources to accomplish it?", hint: "What would make it possible?" },
];

export const PRIORITY_GROUPS = [
  { key: "must", label: "Must accomplish", hint: "The most meaningful goals this year" },
  { key: "important", label: "Important", hint: "Matters deeply, with room to flex" },
  { key: "nice", label: "Nice to accomplish", hint: "Wonderful if the season allows" },
  { key: "later", label: "Later / Not now", hint: "Good ideas that do not need to happen yet" },
] as const;

export const EXAMPLE_THEMES = [
  { name: "Spiritual foundation", keywords: ["god", "pray", "prayer", "bible", "church", "faith", "spiritual", "devotional", "worship", "fast"] },
  { name: "Financial freedom", keywords: ["save", "saving", "savings", "debt", "budget", "invest", "money", "$", "financial", "emergency fund"] },
  { name: "Building healthy relationships", keywords: ["friend", "dating", "relationship", "family", "mom", "dad", "sister", "brother", "reconnect", "community", "mentor"] },
  { name: "Career advancement", keywords: ["promot", "career", "job", "raise", "salary", "certification", "resume", "leadership", "manager"] },
  { name: "Physical wellness", keywords: ["exercise", "workout", "run", "marathon", "5k", "gym", "weight", "health", "sleep", "eat", "walk", "yoga"] },
  { name: "Personal growth", keywords: ["learn", "read", "book", "course", "class", "language", "skill", "journal", "habit"] },
  { name: "Building a family", keywords: ["marriage", "married", "wedding", "baby", "child", "kids", "adopt", "spouse"] },
  { name: "Entrepreneurship", keywords: ["business", "launch", "startup", "side hustle", "brand", "clients", "llc", "product"] },
  { name: "Rest and restoration", keywords: ["rest", "vacation", "travel", "sabbath", "retreat", "peace", "slow", "boundar"] },
];

export const REFLECTION_PROMPTS: { key: string; label: string }[] = [
  { key: "worked", label: "What worked?" },
  { key: "accomplished", label: "What did I accomplish?" },
  { key: "learned", label: "What did I learn?" },
  { key: "challenges", label: "What challenges did I experience?" },
  { key: "shift", label: "What needs to shift?" },
  { key: "grateful", label: "What am I grateful for?" },
  { key: "spiritual", label: "Where did I experience spiritual growth?" },
  { key: "differently", label: "What will I do differently?" },
];

/** Prompt sets per reflection rhythm (drawn from the planner's Weekly Reflection, Reflect & Reset and Year in Review pages). */
export const REFLECTION_SETS: Record<"weekly" | "monthly" | "quarterly" | "annual", string[]> = {
  weekly: ["worked", "shift", "grateful"],
  monthly: ["accomplished", "learned", "shift", "challenges", "grateful", "spiritual"],
  quarterly: ["worked", "accomplished", "learned", "challenges", "shift", "spiritual", "differently"],
  annual: ["accomplished", "learned", "spiritual", "grateful", "differently", "worked", "challenges", "shift"],
};

export const MONTHLY_EXTRA_PROMPTS = [
  { key: "wins", label: "Wins & answered prayers" },
  { key: "adjusting", label: "What needs adjusting" },
  { key: "accountability", label: "Accountability recap" },
];

export const ANNUAL_EXTRA_PROMPTS = [
  { key: "biggest_growth", label: "My biggest growth" },
  { key: "next", label: "What comes next" },
];

export const AFFIRMATION_STARTERS = [
  "I am God's workmanship, created for good works.",
  "I can take one faithful step today.",
  "Progress matters more than perfection.",
  "My steps are ordered, and I walk them with intention.",
];

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTH_SHORT = MONTH_NAMES.map((m) => m.slice(0, 3).toUpperCase());

export const STATUS_LABELS: Record<string, string> = {
  idea: "Idea",
  not_started: "Not started",
  in_progress: "In progress",
  on_hold: "On hold",
  completed: "Completed",
  deferred: "Deferred",
};

export const EFFORT_POINTS = { low: 1, medium: 2, high: 3 } as const;
