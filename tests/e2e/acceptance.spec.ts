import { expect, test, type Page } from "@playwright/test";

/**
 * Walks through the MVP acceptance criteria end to end (Demo Mode / browser storage).
 * Runs on a desktop and a mobile viewport (see playwright.config.ts).
 */

const YEAR = "2031";
const PASSWORD = "faithful-steps-1";

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Create my planner" })).toBeEnabled(); // page is interactive
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create my planner" }).click();
  await page.waitForURL("**/onboarding");
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Create my planner" })).toBeEnabled();
  await page.getByRole("tab", { name: "Sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).last().click();
}

async function settle(page: Page) {
  // Autosave fields commit after a short pause; wait for the saving indicator to finish.
  await page.waitForTimeout(900);
  await expect(page.getByText("Saving…")).toHaveCount(0);
}

test("a user can plan, execute and reflect on a whole year — and their data stays private", async ({ page, browserName }, info) => {
  test.slow();
  const email = `ada+${info.project.name}-${Date.now()}@example.com`;

  // ── Create an account and start an annual plan (guided onboarding) ──
  await signUp(page, "Ada", email);
  await page.getByRole("button", { name: /Start my plan/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click(); // name step (prefilled)
  await page.getByLabel("Planning year").fill(YEAR);
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByLabel("Personal vision for the year").fill("A year of steady faith and bold, faithful steps.");
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByLabel("Word of the year").fill("Steadfast");
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: /Write the vision/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: "Skip" }).click(); // skipping is allowed
  await page.getByRole("button", { name: "Saving", exact: true }).click();
  await page.getByRole("button", { name: /Start dreaming/ }).click();
  await page.waitForURL("**/wishlist");

  // ── Enter at least 20 wishlist items ──
  const areas: [string, [string, string][]][] = [
    ["Spiritual", [["General spiritual dreams", "Grow closer to God"], ["Prayer and devotion", "Pray every morning"], ["Bible study", "Read the whole Bible"], ["Church and worship", "Join a small group"]]],
    ["Physical", [["Fitness", "Run a 5K"], ["Rest and restoration", "Sleep 7 hours"], ["Nutrition", "Cook at home more"], ["Rest and restoration", "Take a sabbath retreat"]]],
    ["Relational", [["Family", "Call my parents weekly"], ["Friendships", "Host a game night"], ["Mentorship", "Find a mentor"], ["Community", "Serve at the food pantry"]]],
    ["Financial", [["Saving", "Save $10,000"], ["Debt freedom", "Pay off my credit card"], ["Giving", "Give 10% faithfully"], ["Saving", "Build an emergency fund"]]],
    ["Career", [["Career advancement", "Get promoted"], ["Business and entrepreneurship", "Start a business"], ["Learning and skills", "Read 12 books"], ["Learning and skills", "Learn Spanish"]]],
  ];
  for (const [area, items] of areas) {
    await page.getByRole("tab", { name: area }).click();
    for (const [section, title] of items) {
      const box = page.getByRole("textbox", { name: `Add to ${section}` });
      await box.fill(title);
      await box.press("Enter");
    }
  }
  await expect(page.getByText("20 dreams")).toBeVisible();

  // ── Convert wishlist items into goals without re-entering information ──
  await page.getByRole("button", { name: 'Make "Get promoted" a goal' }).click();
  await page.getByRole("tab", { name: "Financial" }).click();
  await page.getByRole("button", { name: 'Make "Save $10,000" a goal' }).click();
  await expect(page.getByText("2 became goals")).toBeVisible();
  await settle(page);

  // ── Group goals into themes ──
  await page.goto("/goals/themes");
  await page.getByLabel("New theme name").fill("Financial freedom");
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("button", { name: "Save $10,000", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save $10,000", exact: true })).toHaveAttribute("aria-pressed", "true");

  // ── Rank goals by priority ──
  await page.goto("/goals/focus");
  await page.getByLabel("Move Save $10,000 to").selectOption("must");
  await page.getByLabel("Move Get promoted to").selectOption("important");
  await expect(page.getByRole("heading", { name: /Must accomplish · 1/ })).toBeVisible();
  await settle(page);

  // ── Goal detail: carried-over fields, milestones, months ──
  await page.goto("/goals");
  await page.getByRole("link", { name: /Save \$10,000/ }).click();
  await expect(page.getByLabel("Target", { exact: true })).toHaveValue("10000"); // parsed from the wishlist text
  await page.getByLabel("New milestone").fill("Establish my savings plan");
  await page.getByLabel("Milestone month").selectOption("2");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByLabel("New milestone").fill("Reach $5,000");
  await page.getByLabel("Milestone month").selectOption("7");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "★ FEB" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "JUL" })).toHaveAttribute("aria-pressed", "true");

  // ── Schedule an activity on a specific date, complete it, see progress update ──
  await page.getByRole("button", { name: "Schedule" }).click();
  await page.locator("#act-title").fill("Review income and expenses");
  await page.locator("#act-date").fill(`${YEAR}-02-05`);
  await page.getByRole("button", { name: "Add activity" }).click();
  await expect(page.getByText("0 of 1 activities completed")).toBeVisible();
  await page.getByLabel('Mark "Review income and expenses" done').check();
  await expect(page.getByText("1 of 1 activities completed")).toBeVisible();
  await expect(page.getByText("Goal achievement · 0%")).toBeVisible(); // activities ≠ outcome
  await page.getByLabel("Current", { exact: true }).fill("2500");
  await page.getByLabel("Current", { exact: true }).blur();
  await expect(page.getByText("Goal achievement · 25%")).toBeVisible();
  await settle(page);

  // ── Move a goal to another month without losing its information ──
  await page.goto("/plan");
  const feb = page.getByRole("listitem", { name: "February" });
  await feb.getByRole("button", { name: "Options for Save $10,000" }).click();
  await feb.locator('label:has-text("Move to") select').selectOption("4");
  await expect(page.getByRole("listitem", { name: "April" }).getByText("Save $10,000")).toBeVisible();
  await expect(feb.getByText("Save $10,000")).toHaveCount(0);
  await settle(page);

  // ── Review monthly and weekly plans ──
  await page.goto("/plan/4");
  await expect(page.getByRole("link", { name: /Save \$10,000/ }).first()).toBeVisible();
  await expect(page.getByText("Establish my savings plan")).toBeVisible(); // incomplete milestone travelled with the goal
  await page.getByLabel("Weekly focus").fill("Know my numbers");
  await page.getByLabel("Weekly focus").blur();

  // ── Record reflections ──
  await page.goto(`/reflections?kind=weekly`);
  await page.getByLabel("What worked?").fill("Morning prayer before my phone.");
  await page.getByLabel("What worked?").blur();
  await page.goto("/faith?tab=prayer");
  await page.locator("#pr-body").fill("Lord, help me be a faithful steward.");
  await page.getByRole("button", { name: "Save prayer" }).click();
  await settle(page);

  // ── Sign out and return without losing data ──
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  await signIn(page, email);
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByText("Steadfast")).toBeVisible();
  await page.goto("/goals");
  await page.getByRole("link", { name: /Save \$10,000/ }).click();
  await expect(page.getByLabel("Target", { exact: true })).toHaveValue("10000");
  await expect(page.getByLabel("Current", { exact: true })).toHaveValue("2500");
  await expect(page.getByText("2 of 2 milestones").or(page.getByText("Goal achievement · 25%"))).toBeVisible();
  await page.goto("/reflections?kind=all");
  await expect(page.getByText("Morning prayer before my phone.")).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.getByText("20 dreams")).toBeVisible();

  // ── One user's private data cannot be accessed by another user ──
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await signUp(page, "Grace", `grace+${info.project.name}-${Date.now()}@example.com`);
  await expect(page.getByText("Steadfast")).toHaveCount(0);
  await page.goto("/goals");
  await page.waitForURL("**/onboarding"); // Grace has no plan, and cannot see Ada's
  const leaked = await page.evaluate(() => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("goodyear:v1:u:"));
    const session = JSON.parse(localStorage.getItem("goodyear:v1:session") ?? "null");
    return keys.filter((k) => !k.includes(session)).length > 0;
  });
  expect(leaked).toBe(true); // Ada's data exists on this device…
  await page.getByRole("button", { name: /Start my plan/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByLabel("Planning year").fill(YEAR);
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.goto("/wishlist");
  await expect(page.getByText("0 dreams")).toBeVisible(); // …but Grace's session only ever loads her own namespace
  void browserName;
});

test("sample data loads a complete, explorable year", async ({ page }, info) => {
  await signUp(page, "Sam", `sam+${info.project.name}-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening), Sam/ })).toBeVisible();
  for (const path of ["/wishlist", "/goals", "/goals/focus", "/goals/themes", "/plan", "/plan/2", "/plan/build", "/calendar", "/faith?tab=circle", "/reflections", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main h1").first()).toBeVisible();
  }
  // The planning assistant previews before saving anything
  await page.goto("/plan/build");
  await page.getByRole("button", { name: /Preview my plan/ }).click();
  await expect(page.getByText("Your year at a glance (preview)")).toBeVisible();
  await page.getByRole("button", { name: "Reject & go back" }).click();
  await expect(page.getByRole("button", { name: /Preview my plan/ })).toBeVisible();
});

test("users can choose the Purpose journey and switch journeys without losing anything", async ({ page }, info) => {
  await signUp(page, "Jo", `jo+${info.project.name}-${Date.now()}@example.com`);
  await page.getByRole("button", { name: /The Purpose Journey/ }).click();
  await expect(page.getByRole("heading", { name: "Your Good Year Begins Here" })).toBeVisible();
  await expect(page.getByText("The Good Year / Begin with Intention")).toBeVisible();
  await page.getByRole("button", { name: /Start my plan/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByLabel("Planning year").fill("2032");
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByRole("heading", { name: "Picture the person you're becoming." })).toBeVisible();
  await page.getByRole("button", { name: /Continue/ }).click(); // vision
  await page.getByRole("button", { name: /Continue/ }).click(); // word
  await expect(page.getByRole("heading", { name: "Which values will guide your year?" })).toBeVisible();
  await page.getByRole("button", { name: "Courage", exact: true }).click();
  await page.getByRole("button", { name: "Integrity", exact: true }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByRole("heading", { name: "Choose a guiding statement for your year." })).toBeVisible();
  await page.getByRole("button", { name: /Live on purpose/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: /Start dreaming/ }).click();
  await page.waitForURL("**/wishlist");
  await page.getByRole("tab", { name: "Physical" }).click();
  const box = page.getByRole("textbox", { name: "Add to Fitness" });
  await box.fill("Run a half marathon");
  await box.press("Enter");

  await page.goto("/faith?tab=values");
  await expect(page.getByRole("heading", { name: "Begin with Intention" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Courage", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/");
  await expect(page.getByText("Live on purpose, one intentional step at a time.").first()).toBeVisible();

  // Switch to the Faith journey — everything stays
  await page.goto("/settings");
  await page.getByRole("button", { name: /The Faith Journey/ }).click();
  await page.waitForTimeout(800);
  await page.goto("/faith");
  await expect(page.getByRole("heading", { name: "Begin with God" })).toBeVisible();
  await page.goto("/wishlist");
  await page.getByRole("tab", { name: "Physical" }).click();
  await expect(page.getByText("Run a half marathon")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Live on purpose, one intentional step at a time.").first()).toBeVisible(); // the chosen statement is kept
});

test("the 7-day free trial needs no card, and afterwards the plan stays readable but not editable", async ({ page }, info) => {
  await signUp(page, "Tia", `tia+${info.project.name}-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByText(/days left in your free trial/)).toBeVisible();
  await page.goto("/settings#billing");
  await expect(page.getByText(/Free trial · \d days left/)).toBeVisible();
  await expect(page.getByText("$5.00")).toBeVisible();
  await expect(page.getByText("$29.99")).toBeVisible();

  // Fast-forward: the trial started 10 days ago.
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem("goodyear:v1:session")!);
    const key = `goodyear:v1:u:${session}:profile`;
    const p = JSON.parse(localStorage.getItem(key)!);
    p.trial_started_at = new Date(Date.now() - 10 * 86_400_000).toISOString();
    localStorage.setItem(key, JSON.stringify(p));
  });
  await page.goto("/wishlist");
  await expect(page.getByText("Your free trial has ended. Your plan is safe")).toBeVisible();
  await expect(page.getByText("Develop a stronger relationship with God")).toBeVisible(); // data kept and readable
  const box = page.getByRole("textbox", { name: "Add to Prayer and devotion" });
  await box.fill("Should not be saved");
  await box.press("Enter");
  await expect(page.getByText(/subscribe in Settings to keep planning/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Should not be saved")).toHaveCount(0);
  await page.goto("/settings#billing");
  await expect(page.getByText("Trial ended · read-only")).toBeVisible();
  await expect(page.getByRole("button", { name: /Export all my data/ })).toBeEnabled(); // export always available
});
