# The Good Year · Begin with God

**Speak Life. Discover Purpose. Take Action.**

An annual life-planning app built from *The Good Year* planner, with two guided journeys on one planning engine:

- **The Faith Journey — Begin with God:** Scripture, prayer, devotionals and spiritual reflection.
- **The Purpose Journey — Begin with Intention:** personal values, self-discovery, intentional living and personal growth.

Users choose a journey during onboarding and can switch at any time without losing anything. Journeys are content files (`src/content/journeys`), so a new guided experience is one new file.

It walks you from dreaming to doing:

**Dream → Organize → Prioritize → Plan → Execute → Reflect & Grow**

Annual vision → Themes → Goals → Monthly milestones → Weekly activities → Daily tasks. Every activity can be traced back to a goal for the year.

## What's included (MVP)

| Area | What you can do |
| --- | --- |
| Onboarding | Name, any planning year, vision, word of the year, scripture of the year, "what would make this a good year", focus areas. Every question can be skipped; progress is saved so you can finish later. |
| My Wishlist | Five life areas — Spiritual, Physical, Relational, Financial and Career — each with sub-categories, custom categories and life areas, unlimited items, notes, inspiration images (upload or link), drag-to-reorder, move between categories, brainstorming prompts, one-tap "Make it a goal". |
| My Goals | Every field in the PRD (why, outcome, success criteria, target date, effort, cost, resources, dependencies, priority, status, scripture, prayer, partner…), measurable / milestone / qualitative progress, milestones, activities, linked prayers. |
| Choose Your Focus | Drag goals between Must / Important / Nice / Later (or use the move menu and ↑↓ buttons), guided focus questions, optional weighted priority score with suggestions you can accept or ignore. |
| Themes | Custom themes (many-to-many with goals), suggestions from wishlist text, progress by theme. |
| Annual Plan | 12-month board with an unassigned tray, drag-and-drop, primary ★ + supporting goals, multi-month goals, month themes, workload meter and overload warnings, dependency warnings, defer to next year. |
| Build My Good Year | Collects hours/week, budget, commitments, important dates, pace and priorities, then shows a **preview** (quarters, months, milestones, first weekly activities, priority/theme suggestions, realism warnings). Accept, edit, reject or regenerate — nothing saves until you apply. Runs on-device; no AI or network needed. |
| Monthly & weekly | Theme, primary/supporting goals, milestones, why it matters, scripture, prayer, accountability check-in, mini calendar, progress, Reflect & Reset. Weeks are real Monday–Sunday dates with focus, outcome, priorities, suggested activities (preview first), reminders, reflection and progress. |
| Activities & calendar | One-time and recurring (daily/weekly/monthly) activities, subtasks, priority, duration, notes; month / week / day / filterable list views; drag-to-reschedule with a menu alternative; reschedule / defer / let go — incomplete work never marks a goal as failed. |
| Progress | Annual, monthly and weekly progress; goal achievement shown separately from activity completion; progress by category and theme. |
| Begin with God | Today, devotional library (content-managed), prayer journal with answered prayers, gratitude journal, affirmations, scripture reflections, spiritual-growth goals, accountability circle with check-ins. |
| Reflections | Weekly, monthly, quarterly and Year in Review prompts; review unfinished goals (continue, reschedule, revise, carry forward, release). |
| Reminders | Gentle in-app reminders for activities, deadlines, weekly/monthly planning, devotional, check-ins and reflection — each configurable. |
| Settings | Name, time zone, light/dark/system, reminders, multiple years, sample-data year, JSON export, print, sign out, delete account. |

## Quick start (Demo Mode — no setup)

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000, create an account, and choose **Explore with sample data** to see a full year, or **Start my plan** to begin fresh.

Without Supabase variables the app runs in **Demo Mode**: accounts and data are stored in this browser's `localStorage` (passwords are salted and hashed, each account has its own namespace). It's ideal for trying the app and for tests, but it is not a security boundary and does not sync across devices.

## Connecting Supabase (real accounts)

1. Create a project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local` and fill in:

   | Variable | Where | Notes |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API | Public |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API | Public; safe in the browser because of RLS |
   | `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API | **Server-only.** Used by account deletion, billing (`/api/billing/*`, `/api/stripe/webhook`) and `scripts/verify-rls.mjs`. Never prefix with `NEXT_PUBLIC_`. |

3. Apply the migration and seed (choose one):
   - **Supabase CLI:** `supabase link --project-ref <ref>` then `supabase db push`, then run `supabase/seed.sql` in the SQL editor.
   - **Dashboard:** paste `supabase/migrations/20261130000001_initial_schema.sql`, then `supabase/seed.sql`, into the SQL editor and run them.
4. Under Authentication → Providers, keep Email enabled and turn on "Confirm email". Under URL Configuration, add `https://<your-site>/login` and `https://<your-site>/reset-password` as redirect URLs (and the localhost equivalents for development).
5. Verify data isolation against your project:

   ```bash
   npm run verify:rls
   ```

## Billing (free trial + Stripe, test mode)

- Every new account gets a **7-day free trial with full access and no card**. After it ends, the plan stays readable and exportable; creating or changing content needs a subscription. Data is never deleted.
- Plans: **$5/month** or **$29.99/year** (both journeys included). Prices, trial length and grace days live in the `billing_plans` and `app_config` tables, so they change without a deploy.
- In Demo Mode the trial works and the plans display, but checkout is disabled.

**Set up Stripe in test mode (free):**
1. Create a Stripe account and stay in **Test mode**.
2. Create one product, "The Good Year", with two recurring prices: $5.00 monthly and $29.99 yearly.
3. Put the test price ids into the database:

   ```sql
   update billing_plans set stripe_price_id = 'price_…' where id = 'monthly-usd';
   update billing_plans set stripe_price_id = 'price_…' where id = 'annual-usd';
   ```

4. Turn on the Customer Portal: Settings → Billing → Customer portal. Allow cancel, switching plans and updating the card.
5. Add a webhook endpoint `https://<your-site>/api/stripe/webhook` with these events: `checkout.session.completed`, `customer.subscription.*`, `invoice.paid` and `invoice.payment_failed`. For local testing, use `stripe listen --forward-to localhost:3000/api/stripe/webhook` instead.
6. Set the environment variables:
   - `STRIPE_SECRET_KEY` (an `sk_test_…` key)
   - `STRIPE_WEBHOOK_SECRET`
   - `NEXT_PUBLIC_BILLING_ENABLED=true`
   - `NEXT_PUBLIC_SITE_URL`
7. Test with card `4242 4242 4242 4242`, or `4000 0000 0000 0341` for a failed payment.

**Safety:** live keys (`sk_live_…`) are refused unless `STRIPE_LIVE_APPROVED=true`. Only set that after live billing is approved. Card details are handled entirely by Stripe and never touch this app.

**Free hosting while building:**
- Supabase Free for development and staging. It pauses after a week of inactivity, so it isn't for production.
- Vercel Hobby, which is for non-commercial use, so switch to Pro before taking real payments.
- Stripe test mode.

Paid plans (about $50/month) start only at launch.

## Testing

```bash
npm test
```

Unit tests (Vitest) cover trial and subscription access rules, pricing, dates/weeks and time zones, progress math, recurrence, prioritization, wishlist → goal conversion, roadmap moves, workload warnings, dependencies, demo data integrity and the planning assistant.

```bash
npm run build && npm run test:e2e
```

GitHub Actions runs typecheck, unit tests, an RLS check on every migration, the build and the end-to-end suite on every pull request.

End-to-end tests (Playwright, desktop + mobile viewports) cover the free trial and read-only mode, journeys, and the MVP acceptance criteria: sign up, onboarding, 20 wishlist items, convert to goals, themes, priorities, milestones, month moves, scheduling and completing activities, reflections, sign out/in persistence, and isolation between two users.

```bash
npm run typecheck
```

## Deployment

The app is a standard Next.js 15 app (App Router). On Vercel (or any Node host): set the three environment variables above, build with `npm run build`, start with `npm start`. Run migrations against production before deploying a new version. The app is an installable PWA (manifest + a minimal service worker that caches the app shell, never your data).

## Project structure

```
src/app/                 Routes (see docs/IMPLEMENTATION.md for the full map)
src/components/          UI kit, activity rows/editor, sortable lists, goal cards, reflection forms
src/lib/                 types, store (optimistic autosave), backends (Supabase + local), domain logic
src/content/             Planner methodology, KJV scriptures from the planner, devotional registry
supabase/                Migration (schema + RLS) and seed
tests/unit, tests/e2e    Vitest and Playwright suites
scripts/verify-rls.mjs   Live RLS isolation check
docs/                    Implementation plan, data model, assumptions, content guide
```

## Commercial roadmap

The plan for turning this into a subscription SaaS — target architecture, data model (ERD), Stripe billing, costs and scaling triggers per milestone (100 → 1M paying subscribers), security, performance targets, and a phased roadmap with acceptance criteria — is in [docs/SAAS_ARCHITECTURE.md](docs/SAAS_ARCHITECTURE.md). Nothing paid is provisioned and Stripe stays in test mode until approved.

## Adding devotionals

See [docs/CONTENT.md](docs/CONTENT.md). The library ships empty on purpose: only the author's original manuscripts should be added, and no content is invented or attributed to the author.
