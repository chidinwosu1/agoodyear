# Implementation plan, architecture & status

## 1. Source review

The repository was empty. The planner PDF (107 pages, 2027 edition) has this structure, and each part maps to a feature:

| Planner pages | App feature |
| --- | --- |
| "Your Good Year Begins Here" / Heart of this planner | Onboarding welcome, encouraging copy ("progress matters more than perfection") |
| The Wishlist: Personal / Relationship / Career goals | My Wishlist, reorganized into five life areas (Spiritual, Physical, Relational, Financial, Career) with prompts for each |
| Prioritize Your Wishlist (Top priorities / Later) | Choose Your Focus priority groups |
| Choose Your Focus (Why / Require / Say no to) | Focus questions on each goal |
| Your Accountability Circle | Faith → Accountability circle |
| Your 12 Monthly Themes (Theme + Wishlist goal) | Annual Plan board |
| Month / Monthly Focus (theme, one main goal, why, check-in) | Monthly workspace |
| Month / Calendar | Calendar + monthly mini-calendar |
| Month / Week 1–5 (outcome, action steps, accountability reminder, reflection) | Weekly workspace, real calendar weeks |
| Month / Reflect & Reset (wins & answered prayers, learned, adjusting, accountability recap) | Monthly reflection |
| The Year in Review | Annual reflection |
| KJV verse on every page | `src/content/scriptures.ts` (16 verses, rotated weekly / monthly as in the planner) |

## 2. Architecture

- **Next.js 15 App Router + TypeScript + Tailwind v4.** Pages are client components that read a single Zustand store.
- **Storage abstraction (`src/lib/backend`).** One `Backend` interface with two implementations:
  - `SupabaseBackend` — Supabase Auth + Postgres. Only the anon key reaches the browser; RLS scopes every row to `auth.uid()`.
  - `LocalBackend` — Demo Mode in `localStorage`, namespaced per local account.
  This keeps the UI independent of the database and lets a future native app reuse `src/lib` unchanged.
- **Optimistic autosave (`src/lib/store.ts`).** Every change updates the UI immediately, then persists through a serialized write queue, so dependent writes arrive in order. Failed writes roll back and show a friendly message. The header shows "Saving… / Saved".
- **Domain logic is pure and tested** (`dates`, `progress`, `planning`, `recurrence`, `reminders`, `assistant`, `agenda`).
- **Client-generated UUIDs** for every row. A goal keeps its id (and its milestones, activities, prayers and reflections) however often it is rescheduled; moving a goal between months updates its existing `goal_months` row.
- **Time zones.** Dates are stored as calendar dates (`YYYY-MM-DD`). "Today" is computed in the user's chosen IANA zone (`todayInZone`). Weeks run Monday–Sunday, and a week belongs to the month that contains its Thursday, so every week has exactly one home.
- **Accessibility.** dnd-kit with pointer, touch and keyboard sensors and screen-reader instructions. Every drag also has a non-drag alternative (move menus, ↑↓ buttons, date pickers). Labelled controls, visible focus rings, skip link, `aria-current`, `aria-pressed`, live regions for toasts and saving, reduced-motion support, light/dark color tokens with AA contrast, 40–44px touch targets.

## 3. Data model

All of the PRD's entities are covered (see `supabase/migrations/…_initial_schema.sql`):

| PRD entity | Table |
| --- | --- |
| User | `auth.users` + `profiles` (name, time zone, color mode, reminder prefs, AI consent, active plan) |
| Annual Plan | `annual_plans` (unique per user + year) |
| Life Category | `life_categories` (self-referencing `parent_id` for sub-categories) |
| Wishlist Item | `wishlist_items` (`converted_goal_id` ↔ `goals.wishlist_item_id`) |
| Theme / Goal Theme | `themes`, `goal_themes` (many-to-many) |
| Goal | `goals` (all PRD fields, `depends_on uuid[]`, `focus_answers`, `scores`) |
| Monthly Plan | `monthly_plans` (one per plan + month) + `goal_months` (goal ↔ month, role primary/supporting) |
| Goal Milestone | `milestones` (goal, month, due date) |
| Weekly Plan | `weekly_plans` (keyed by real `week_start`) |
| Activity | `activities` (goal, milestone, `parent_activity_id` for subtasks, status todo/done/deferred/canceled) |
| Recurring Activity | `recurring_activities` (rule + per-date completions/skips; expanded on the fly) |
| Accountability Partner / Check-In | `accountability_partners`, `checkins` |
| Devotional / Scripture | `devotionals` (published, read-only for users), `scriptures` (seeded KJV) |
| Prayer | `prayers` (optional goal, answered state) |
| Reflection | `reflections` (kind: weekly / monthly / quarterly / annual / gratitude / scripture / affirmation / journal; `period_key`; `answers` JSON) |
| Notification | `notifications` (dismiss/snooze state for computed reminders) + `profiles.reminder_prefs` |

**Security:** every user table has `user_id default auth.uid()`, RLS enabled and forced, and select/insert/update/delete policies on `user_id = auth.uid()`. A trigger rejects rows whose `plan_id` belongs to another user, so nobody can attach data to someone else's plan even if they know its id. Deleting the auth user cascades to all of their data.

## 4. Routes

| Route | Purpose |
| --- | --- |
| `/login` | Sign up / sign in |
| `/onboarding` (`?new=1` for another year) | Guided annual vision setup |
| `/` | Home dashboard |
| `/wishlist` | My Wishlist |
| `/goals`, `/goals/[id]`, `/goals/focus`, `/goals/themes` | Goals, goal detail, Choose Your Focus, Themes |
| `/plan`, `/plan/[month]?week=`, `/plan/build` | Annual board, monthly + weekly workspaces, Build My Good Year |
| `/calendar?view=month\|week\|day\|list` | Calendar |
| `/faith?tab=…` | Begin with God (today, devotionals, prayer, gratitude, affirmations, scripture, spiritual growth, circle) |
| `/reflections?kind=…&period=…` | Reflections and goal review |
| `/settings` | Profile, reminders, years, data export, account |
| `DELETE /api/account` | Server-side account deletion (Supabase mode) |

Reusable components: `ui.tsx` (Button, Card, AutoField, SelectField, Check, Modal, Tabs, ProgressBar/Ring, ScriptureQuote, EmptyState, Skeleton), `activities.tsx` (ActivityRow, HabitRow, ActivityEditor), `sortable.tsx`, `goal-bits.tsx`, `reflection-form.tsx`, `quick-wish.tsx`, `app-shell.tsx`.

## 5. Assumptions & decisions to review

1. **Demo Mode.** No Supabase project was available while building, so a browser-local backend was added. It powers the automated tests and lets anyone try the app with zero setup. Production should use Supabase.
2. **Planning assistant without AI.** "Build My Good Year" uses a transparent rules-based planner (templates for savings, faith, fitness, career, business, travel, relationships, learning) behind a `PlanningProvider` interface. An AI provider can be added server-side later, gated by the saved consent setting. Nothing is ever applied without the user accepting it.
3. **Workload.** Effort points are low 1 / medium 2 / high 3. A month warns at more than 6 points or 3+ high-effort goals.
4. **Weeks** belong to the month containing their Thursday (ISO-style), giving 4–5 weekly pages per month like the planner.
5. **"Release" a goal** sets it to deferred with no target year and records the release date. "Carry to next year" sets `deferred_to_year`.
6. **Devotional library ships empty.** The four devotional manuscripts weren't provided, and the PRD forbids inventing content.
7. **Images** are stored as https links or downscaled data URLs on the wishlist row. Moving to Supabase Storage is a good next step for large libraries.
8. **Notifications are in-app only.** Push and email reminders need a background worker and are out of MVP scope.

## 6. Status — Phase 1 (MVP)

**Completed:** all 12 MVP items in §23, plus calendar, accountability circle, the full Begin with God section, reminders, export/deletion, PWA manifest, light/dark mode, the planning assistant, sample data, and unit + e2e tests that cover the §24 acceptance criteria.

**Known limitations / next phases:**
- RLS was verified by design and with `scripts/verify-rls.mjs`, but that script has not yet been run against a live Supabase project in this environment (no credentials). Run `npm run verify:rls` after connecting.
- No import (export is JSON only); no printable planner export yet (browser print works per page).
- Offline editing is not queued. The service worker caches the shell only.
- Push/email notifications, external calendar sync, payments and social features are intentionally deferred (§23).
- Recurring activities can be completed or skipped per date, but individual occurrences can't be moved to another date.
