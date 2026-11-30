import { makeRow } from "./defaults";
import { addDays, lastDayOfMonth, toISO, todayInZone, weeksOfMonth } from "./dates";
import { seedCategories } from "./seed";
import { emptyPlanData, type AnnualPlan, type Goal, type PlanData } from "./types";
import { findScripture } from "@/content/scriptures";

/** Deterministic 0..1 from a string, so demo data is stable between runs. */
function rand(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Realistic sample year used for "Explore with sample data" and automated tests.
 * People and content are fictional; scripture is KJV as quoted in the planner. No devotional text is invented.
 */
export function buildDemoPlan(planId: string, year: number, today: string = todayInZone()): { plan: Partial<AnnualPlan>; data: PlanData } {
  const d = emptyPlanData();
  const past = (date: string) => date < today;
  const iso = (m: number, day: number) => toISO(new Date(year, m - 1, day));

  const plan: Partial<AnnualPlan> = {
    vision: "A year of steady faith, healthy rhythms, and bold steps toward the work God has placed on my heart.",
    word_of_year: "Steadfast",
    scripture_ref: "Habakkuk 2:2",
    scripture_text: findScripture("Habakkuk 2:2")!.text,
    good_year_answer: "Waking up rested and prayerful, money in savings, a business idea tested, and deeper friendships.",
    focus_areas: ["Spiritual growth", "Financial goals", "Health and wellness", "Career advancement", "Friendships"],
    onboarding_step: 7,
    onboarding_complete: true,
  };

  // Categories
  d.life_categories = seedCategories(planId);
  const cat = (name: string) => d.life_categories.find((c) => c.name === name)!.id;

  // Themes
  const themeNames = [
    ["Spiritual foundation", "#B8924A"],
    ["Financial freedom", "#7C9A7E"],
    ["Physical wellness", "#C98B8B"],
    ["Career advancement", "#6F7FA8"],
    ["Building healthy relationships", "#D9A5A0"],
    ["Entrepreneurship", "#A07CA8"],
    ["Rest and restoration", "#8FA9B8"],
    ["Personal growth", "#C4A77D"],
  ] as const;
  d.themes = themeNames.map(([name, color], i) => makeRow("themes", planId, { name, color, sort_order: i }));
  const theme = (name: string) => d.themes.find((t) => t.name === name)!.id;

  // Accountability circle
  const maya = makeRow("accountability_partners", planId, {
    name: "Maya (sample)", contact: "maya@example.com", support: "Weekly prayer and honest questions about my savings goal.", frequency: "biweekly",
  });
  const jordan = makeRow("accountability_partners", planId, {
    name: "Jordan (sample)", contact: null, support: "Workout buddy and business-idea sounding board.", frequency: "monthly",
  });
  d.accountability_partners = [maya, jordan];

  // Wishlist (22 items)
  const wish: [string, string, string | null][] = [
    ["Develop a stronger relationship with God", "Spiritual growth", "Mornings with the Word before my phone."],
    ["Read the whole Bible", "Spiritual growth", null],
    ["Exercise consistently", "Health and wellness", "Three workouts a week, even short ones."],
    ["Run a 5K", "Health and wellness", null],
    ["Sleep 7 hours most nights", "Health and wellness", null],
    ["Save $10,000", "Financial goals", "Emergency fund first."],
    ["Pay off my credit card", "Financial goals", null],
    ["Travel internationally", "Travel and experiences", "Portugal or Ghana?"],
    ["Read 12 books", "Education and personal development", null],
    ["Learn conversational Spanish", "Education and personal development", null],
    ["Make my apartment feel peaceful", "Home and lifestyle", "Declutter, plants, a prayer corner."],
    ["Be more intentional about dating", "Romantic relationships", null],
    ["Call my parents every Sunday", "Marriage and family", null],
    ["Reconnect with old friends", "Friendships", "Host a game night each quarter."],
    ["Serve at the food pantry monthly", "Community", null],
    ["Find a mentor", "Mentorship", null],
    ["Get promoted", "Career advancement", "Senior role by Q4."],
    ["Ask for a raise", "Income growth", null],
    ["Start a business", "Business and entrepreneurship", "Small-batch candle shop."],
    ["Lead a project at work", "Leadership", null],
    ["Earn a project management certification", "Professional development", null],
    ["Leave work at work by 6pm", "Work-life balance", null],
  ];
  d.wishlist_items = wish.map(([title, c, notes], i) => makeRow("wishlist_items", planId, { title, category_id: cat(c), notes, sort_order: i }));
  const wishItem = (title: string) => d.wishlist_items.find((w) => w.title === title)!;

  // Goals converted from wishlist items
  const g = (title: string, fields: Partial<Goal>, themes: string[]): Goal => {
    const w = wishItem(title);
    const goal = makeRow("goals", planId, { title, wishlist_item_id: w.id, category_id: w.category_id, description: w.notes, ...fields });
    w.converted_goal_id = goal.id;
    d.goals.push(goal);
    themes.forEach((t) => d.goal_themes.push(makeRow("goal_themes", planId, { goal_id: goal.id, theme_id: theme(t) })));
    return goal;
  };

  const monthNow = Number(today.slice(0, 4)) === year ? Number(today.slice(5, 7)) : Number(today.slice(0, 4)) > year ? 13 : 0;
  const savedSoFar = Math.min(10000, Math.max(0, (monthNow - 2) * 900));

  const god = g("Develop a stronger relationship with God", {
    priority_group: "must", priority_rank: 0, status: monthNow > 1 ? "in_progress" : "not_started", progress_type: "qualitative",
    manual_progress: Math.min(90, monthNow * 7), effort: "medium", why: "Everything else flows from time with God.",
    desired_outcome: "A daily, unhurried prayer and Bible rhythm.", success_criteria: "Morning prayer 5+ days a week for 3 months straight.",
    scripture_ref: "Matthew 6:33", scripture_text: findScripture("Matthew 6:33")!.text, prayer: "Lord, order my steps this year.", partner_id: maya.id,
    scores: { importance: 5, urgency: 4, impact: 5, readiness: 4, resources: 5 }, target_date: lastDayOfMonth(year, 12),
  }, ["Spiritual foundation"]);
  const save = g("Save $10,000", {
    priority_group: "must", priority_rank: 1, status: monthNow > 2 ? "in_progress" : "not_started", progress_type: "measurable",
    target_value: 10000, current_value: savedSoFar, unit: "$", effort: "medium", why: "Peace of mind and freedom to say yes to the right things.",
    desired_outcome: "A fully funded emergency fund.", success_criteria: "$10,000 in a high-yield savings account.", partner_id: maya.id,
    scripture_ref: "Proverbs 16:3", scripture_text: findScripture("Proverbs 16:3")!.text, target_date: lastDayOfMonth(year, 12),
    scores: { importance: 5, urgency: 4, impact: 4, readiness: 4, resources: 3 },
  }, ["Financial freedom"]);
  const fit = g("Exercise consistently", {
    priority_group: "important", priority_rank: 0, status: monthNow > 3 ? "in_progress" : "not_started", progress_type: "milestone", effort: "medium",
    desired_outcome: "Strength and energy for the work I'm called to.", partner_id: jordan.id, scripture_ref: "Philippians 4:13",
    scripture_text: findScripture("Philippians 4:13")!.text, scores: { importance: 4, urgency: 3, impact: 4, readiness: 4, resources: 4 },
  }, ["Physical wellness"]);
  const promo = g("Get promoted", {
    priority_group: "important", priority_rank: 1, status: monthNow > 4 ? "in_progress" : "not_started", progress_type: "milestone", effort: "high",
    desired_outcome: "Senior role with more ownership.", success_criteria: "Offer letter for the senior position.", target_date: iso(10, 31),
    scores: { importance: 4, urgency: 3, impact: 4, readiness: 3, resources: 3 },
  }, ["Career advancement"]);
  const biz = g("Start a business", {
    priority_group: "important", priority_rank: 2, status: monthNow > 5 ? "in_progress" : "idea", progress_type: "milestone", effort: "high", cost: 1500,
    resources: "Weekend time, $1,500 startup budget, Jordan's feedback.", depends_on: [save.id], dependencies: "Savings plan in place first.",
    desired_outcome: "First 25 paying customers.", scores: { importance: 4, urgency: 2, impact: 4, readiness: 2, resources: 2 }, partner_id: jordan.id,
  }, ["Entrepreneurship", "Financial freedom"]);
  const travel = g("Travel internationally", {
    priority_group: "nice", priority_rank: 0, status: monthNow > 9 ? "completed" : "not_started", progress_type: "milestone", effort: "high", cost: 3500,
    completed_at: monthNow > 9 ? new Date(year, 8, 20).toISOString() : null, depends_on: [save.id],
    scores: { importance: 3, urgency: 2, impact: 3, readiness: 3, resources: 2 },
  }, ["Rest and restoration"]);
  const dating = g("Be more intentional about dating", {
    priority_group: "nice", priority_rank: 1, status: "in_progress", progress_type: "qualitative", manual_progress: 40, effort: "low",
    scores: { importance: 3, urgency: 2, impact: 3, readiness: 3, resources: 4 },
  }, ["Building healthy relationships"]);
  const books = g("Read 12 books", {
    priority_group: "nice", priority_rank: 2, status: "in_progress", progress_type: "measurable", target_value: 12,
    current_value: Math.min(12, Math.max(0, monthNow - 1)), unit: "books", effort: "low",
  }, ["Personal growth"]);
  const friends = g("Reconnect with old friends", {
    priority_group: "later", priority_rank: 0, status: "not_started", progress_type: "qualitative", effort: "low",
  }, ["Building healthy relationships"]);
  g("Learn conversational Spanish", { priority_group: "later", priority_rank: 1, status: "deferred", deferred_to_year: year + 1, effort: "medium" }, []);
  g("Find a mentor", { priority_group: "unsorted", status: "idea", effort: "low" }, ["Career advancement"]);

  // Roadmap (mirrors the "Build My Good Year" example)
  const roadmap: [number, string, string, Goal, Goal[]][] = [
    [1, "Foundation", "Spiritual foundation", god, [books]],
    [2, "Savings strategy", "Financial freedom", save, []],
    [3, "Health", "Physical wellness", fit, [god]],
    [4, "Promotion strategy", "Career advancement", promo, [save]],
    [5, "Validate the idea", "Entrepreneurship", biz, [fit]],
    [6, "Plan the adventure", "Rest and restoration", travel, [promo]],
    [7, "Take bold action", "Entrepreneurship", biz, [save]],
    [8, "Relationships", "Building healthy relationships", dating, [friends]],
    [9, "Adventure", "Rest and restoration", travel, []],
    [10, "Career advancement", "Career advancement", promo, [biz]],
    [11, "Gratitude", "Financial freedom", save, [god]],
    [12, "Reflection", "Spiritual foundation", god, []],
  ];
  for (const [month, text, th, primary, supporting] of roadmap) {
    const s = findScripture(month % 2 ? "Matthew 19:26" : "Proverbs 16:3")!;
    d.monthly_plans.push(makeRow("monthly_plans", planId, {
      month, theme_text: text, theme_id: theme(th), scripture_ref: s.reference, scripture_text: s.text,
      why: month === 2 ? "A clear savings plan now makes every other goal this year possible." : null,
      checkin_partner_id: month % 2 ? maya.id : jordan.id, checkin_date: iso(month, 15),
    }));
    const add = (goal: Goal, role: "primary" | "supporting", i: number) => {
      if (!d.goal_months.some((gm) => gm.goal_id === goal.id && gm.month === month))
        d.goal_months.push(makeRow("goal_months", planId, { goal_id: goal.id, month, role, sort_order: i }));
    };
    add(primary, "primary", 0);
    supporting.forEach((sg, i) => add(sg, "supporting", i + 1));
  }

  // Milestones
  const ms = (goal: Goal, title: string, month: number, day = 28) => {
    const due = iso(month, Math.min(day, Number(lastDayOfMonth(year, month).slice(8))));
    const done = past(due) && rand(title) > 0.3; // a few past milestones are still in progress, like real life
    const m = makeRow("milestones", planId, { goal_id: goal.id, title, month, due_date: due, completed: done, completed_at: done ? new Date(due).toISOString() : null, sort_order: month });
    d.milestones.push(m);
    return m;
  };
  ms(god, "Create a morning prayer routine", 1);
  ms(god, "Finish the Gospels", 6);
  ms(god, "Write my year-end testimony", 12, 20);
  const savePlan = ms(save, "Establish my savings plan", 2);
  ms(save, "Reach $2,500", 4, 30);
  ms(save, "Reach $5,000", 7, 31);
  ms(save, "Reach $10,000", 11, 30);
  ms(fit, "Establish a 3x/week routine", 3, 31);
  ms(fit, "Run a 5K", 9, 15);
  ms(promo, "Develop a promotion strategy", 4, 30);
  ms(promo, "Lead a visible project", 7);
  ms(promo, "Promotion conversation", 10);
  ms(biz, "Validate the business idea with 10 interviews", 5, 31);
  ms(biz, "Launch the online shop", 7, 31);
  ms(travel, "Book flights and lodging", 6, 30);
  ms(travel, "Take the trip", 9, 25);

  // February savings activities, week by week (the "Save $10,000" example)
  const febWeeks = weeksOfMonth(year, 2);
  ["Review income and expenses", "Identify unnecessary spending", "Create a monthly savings budget", "Automate savings transfers"].forEach((title, i) => {
    const date = addDays(febWeeks[Math.min(i, febWeeks.length - 1)].start, 2);
    d.activities.push(makeRow("activities", planId, {
      title, goal_id: save.id, milestone_id: savePlan.id, scheduled_date: date, due_date: addDays(date, 2), duration_minutes: 45,
      priority: i === 3 ? "high" : "medium", status: past(date) ? "done" : "todo", completed_at: past(date) ? new Date(date).toISOString() : null, is_priority: true, sort_order: i,
    }));
  });

  // A few activities around "today" so the dashboard and calendar have something real to show
  const near: [string, Goal | null, number, "low" | "medium" | "high"][] = [
    ["Write down my annual vision", god, -2, "high"],
    ["Schedule accountability check-in", save, 0, "medium"],
    ["Transfer this month's savings", save, 0, "high"],
    ["Draft the business one-pager", biz, 1, "medium"],
    ["Complete my weekly reflection", null, 3, "low"],
    ["Plan next month's theme", null, 5, "medium"],
  ];
  const yearStart = iso(1, 1);
  const yearEnd = iso(12, 31);
  const anchor = today < yearStart ? yearStart : today > yearEnd ? yearEnd : today;
  near.forEach(([title, goal, offset, priority], i) => {
    const date = addDays(anchor, offset);
    const done = offset < 0;
    d.activities.push(makeRow("activities", planId, {
      title, goal_id: goal?.id ?? null, scheduled_date: date, priority, status: done ? "done" : "todo", is_priority: i < 4,
      completed_at: done ? new Date().toISOString() : null, duration_minutes: 30, sort_order: 10 + i,
    }));
  });
  // Subtasks on the business one-pager
  const onePager = d.activities.find((a) => a.title === "Draft the business one-pager")!;
  ["Describe the customer", "List three products", "Estimate startup costs"].forEach((title, i) =>
    d.activities.push(makeRow("activities", planId, { title, goal_id: biz.id, parent_activity_id: onePager.id, scheduled_date: onePager.scheduled_date, status: i === 0 ? "done" : "todo", sort_order: i })),
  );
  // Monthly milestones-of-the-month activities for months that have passed
  for (let m = 1; m <= 12; m++) {
    const wk = weeksOfMonth(year, m);
    const date = addDays(wk[1]?.start ?? wk[0].start, 1);
    d.activities.push(makeRow("activities", planId, {
      title: `Review progress on ${roadmap[m - 1][3].title.toLowerCase()}`, goal_id: roadmap[m - 1][3].id, scheduled_date: date,
      status: past(date) ? (rand(`r${m}`) > 0.2 ? "done" : "todo") : "todo", priority: "medium", duration_minutes: 30, sort_order: 50 + m,
    }));
  }

  // Recurring habits
  const prayer = makeRow("recurring_activities", planId, {
    title: "Morning prayer & Scripture", goal_id: god.id, frequency: "daily", weekdays: [], start_date: iso(1, 4), end_date: null, duration_minutes: 20,
  });
  const workout = makeRow("recurring_activities", planId, {
    title: "Workout", goal_id: fit.id, frequency: "weekly", weekdays: [1, 3, 5], start_date: iso(3, 1), end_date: null, duration_minutes: 45,
  });
  for (const r of [prayer, workout]) {
    for (let day = r.start_date; day < today && day <= yearEnd; day = addDays(day, 1)) {
      const dow = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8))).getDay();
      if (r.frequency === "weekly" && !r.weekdays.includes(dow)) continue;
      if (rand(r.title + day) < 0.78) r.completions.push(day);
    }
  }
  d.recurring_activities = [prayer, workout];

  // Accountability check-ins
  for (let m = 1; m <= 12; m++) {
    const date = iso(m, 15);
    d.checkins.push(makeRow("checkins", planId, {
      partner_id: m % 2 ? maya.id : jordan.id, goal_id: roadmap[m - 1][3].id, date, completed: past(date),
      notes: past(date) ? "Encouraging conversation. Prayed together and set next steps." : null,
    }));
  }

  // Weekly plans for the current week and February week 1
  const cw = weeksOfMonth(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7))).find((w) => w.start <= anchor && w.end >= anchor);
  if (cw) d.weekly_plans.push(makeRow("weekly_plans", planId, { week_start: cw.start, month: cw.month, focus: "Finish strong and rest well", outcome: "Savings transfer done and one business step taken.", goal_id: save.id }));
  d.weekly_plans.push(makeRow("weekly_plans", planId, { week_start: febWeeks[0].start, month: 2, focus: "Know my numbers", outcome: "Every expense from last month categorized.", goal_id: save.id }));

  // Prayer, gratitude and reflections (written by the "user" — no devotional content is invented)
  d.prayers.push(
    makeRow("prayers", planId, { title: "Wisdom with money", body: "Lord, help me be a faithful steward and generous with what I have.", goal_id: save.id }),
    makeRow("prayers", planId, { title: "Open doors at work", body: "Give me favor and courage for the promotion conversation.", goal_id: promo.id }),
    makeRow("prayers", planId, { title: "My family", body: "Keep my parents healthy and our Sunday calls joyful.", answered: true, answered_note: "Dad's surgery went well!", answered_at: new Date(year, 3, 2).toISOString() }),
  );
  d.reflections.push(
    makeRow("reflections", planId, { kind: "monthly", period_key: `${year}-01`, answers: { accomplished: "Prayed most mornings and wrote my vision.", learned: "Small, consistent steps beat big bursts.", shift: "Go to bed earlier so mornings work.", wins: "Got through January without skipping my quiet time more than twice.", grateful: "My accountability partner Maya." } }),
    makeRow("reflections", planId, { kind: "gratitude", period_key: anchor, body: "Grateful for a warm home, honest friends, and new mercies this morning." }),
    makeRow("reflections", planId, { kind: "affirmation", body: "I am God's workmanship, created for good works." }),
    makeRow("reflections", planId, { kind: "scripture", scripture_ref: "Habakkuk 2:2", title: "Write the vision", body: "Writing my goals down makes them real and lets me run with them." }),
  );

  return { plan, data: d };
}
