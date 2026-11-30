# The Good Year — Commercial SaaS Architecture & Scaling Plan

Status: **proposal for approval**. Nothing here provisions paid infrastructure or enables live payments. Every item marked **🔒 Approval** needs your explicit go-ahead first.

Pricing in this document follows your latest instruction: **$5.00/month or $29.99/year, 7-day free trial, both journeys included**. This replaces the earlier $2/$20 figures.

---

## 1. Summary

| Decision | Recommendation | Why |
| --- | --- | --- |
| Shape of the system | **Microservices** (owner decision, §16): nine independently deployable services behind one web front end, communicating via APIs and events | Each part scales, deploys and fails independently. Private journal data is isolated in its own service and database. |
| Hosting | **Vercel** (web front end + CDN) + **Google Cloud Run** (services, scale-to-zero containers) + **Supabase** (Postgres, Auth, Storage) | Pay-per-use containers keep idle services near $0 early on. Everything is managed; no servers to patch. |
| Database | Postgres with RLS everywhere, Supavisor pooling, PITR, read replica from 100k | One relational source of truth. RLS is the last line of defense for private content. |
| Billing | **Stripe Checkout + Billing + Customer Portal**, prices in a `billing_plans` table | Pricing, trials and promotions change without a deploy. No card data ever touches us. |
| Events & jobs | **Google Pub/Sub** event bus + transactional outbox in each service; Cloud Scheduler for timed jobs | Services stay decoupled. No event is lost if a service is briefly down. |
| Email | One transactional provider (Resend, Postmark or Amazon SES) behind the Notifications service | SES is cheapest at scale; Resend/Postmark are easiest to start. Swappable. |
| Analytics | **First-party aggregates in Postgres** (daily rollups), not a paid analytics SaaS | Keeps cost per user near zero and keeps private content out of third parties. |
| AI | None in routine flows. The current planner is rules-based and on-device. | Any AI feature needs a budget cap, per-user limits, consent and your approval. |

**Unit economics at a glance** (Stripe list prices, US card, 2025: 2.9% + $0.30 per charge, Billing 0.7%; verify current rates before launch):

| Plan | Price | Stripe processing | Stripe Billing | Net to you | Net per month |
| --- | --- | --- | --- | --- | --- |
| Monthly | $5.00 | $0.445 | $0.035 | **≈ $4.52** | $4.52 |
| Annual | $29.99 | $1.17 | $0.21 | **≈ $28.61** | $2.38 |

Payment fees are your largest variable cost, at 9–10% of monthly revenue. **Infrastructure is expected to stay under ~2% of revenue at every milestone** (§7). International cards add ~1.5% and currency conversion ~1%. Stripe Tax, if used, adds 0.5% per transaction.

---

## 2. Audit of the current application

### What exists and should be preserved
- A complete planning experience: wishlist → goals → focus → themes → 12-month roadmap → monthly/weekly plans → activities/calendar → progress → reflections. It also has accountability, reminders, export and account deletion.
- **Two guided journeys** (Faith / Purpose) as configurable content over one engine (`src/content/journeys`).
- The planner's branding (palette, cover art, typography, page rail), now applied app-wide.
- A relational schema with RLS on every user table and a plan-ownership trigger (`supabase/migrations`).
- A storage abstraction (`Backend` interface) with Supabase and browser-local implementations.
- Unit tests (28) and Playwright end-to-end tests (desktop + mobile) covering the acceptance criteria.

### Limitations and technical debt (ranked)

| # | Issue | Impact at scale | Fix (phase) |
| --- | --- | --- | --- |
| 1 | The client loads **every row of the active plan** (`loadPlan`) and keeps it in memory | Fine for one user-year (~1–3k rows). It wastes bandwidth on slow phones and grows with multi-year history. | Route-scoped queries plus a client cache. Calendar loads date ranges, lists paginate. (P1) |
| 2 | Business logic and writes run **in the browser**, directly against tables (RLS-protected) | Entitlement checks, rate limits and server-side validation can't be enforced centrally. | Move mutations behind server actions / route handlers in a `domain` + `data` layer. Keep RLS as defense in depth. (P1) |
| 3 | No **subscription / entitlement** model | Can't charge or gate access | `billing` module, Stripe, `entitlements` view (P2) |
| 4 | Auth UI lacks **email verification UX, password reset, social login** | Support load, account recovery risk | Supabase Auth flows + Google/Apple OAuth (P1) |
| 5 | **Reminders are computed client-side only**; no email or push | Weak retention outside the app | `notifications` module, queue, provider, preferences (P3) |
| 6 | No **roles, admin area, audit log, or rate limiting** | Security and operations gaps | `user_roles`, `audit_log`, rate limiter, admin app (P1/P5) |
| 7 | Wishlist images stored as **data URLs in rows** | Bloats rows, backups and egress | Supabase Storage with signed URLs and image transforms (P1) |
| 8 | **Demo Mode** (localStorage backend) is in the production bundle | Confusing in production, larger bundle | Build-time flag; dev and test only (P1) |
| 9 | Strings are **hard-coded in English** (journey content is centralized; UI chrome isn't) | Blocks translation | `next-intl` message catalogs, locale-aware content (P6) |
| 10 | No **CI/CD, error monitoring, or staging** | Regressions reach users | GitHub Actions, Sentry, staging project (P1) |
| 11 | First-load JS ~210–230 KB per route | Slower on low-end phones | Performance budget: lazy-load dnd-kit, the editor modals and admin (P6) |
| 12 | Recurring-activity completions are stored as arrays per rule | Fine per year; unbounded across many years | Move to a `recurring_completions` table when multi-year history is common (P6) |

---

## 3. Target architecture — microservices

### 3.1 In plain words
The Good Year becomes a set of small, separate programs ("services"), each responsible for one job and owning its own data. The website talks to them through one front door (the gateway). When something happens in one service, such as "subscription started" or "goal completed", it announces it on an **event bus**, and any service that cares reacts. If the notifications service is down for a minute, planning keeps working, and the missed messages are delivered when it comes back.

### 3.2 Service catalog

| # | Service | Owns (data) | Main jobs | Scales with | Privacy level |
| --- | --- | --- | --- | --- | --- |
| 1 | **Web app / gateway** (Next.js on Vercel) | No database | All screens, sign-in session, routes each request to the right service, caches public content | Page views | Passes tokens only |
| 2 | **Identity** | `profiles`, `user_roles`, preferences, consents, journey choice | Sign-up, profile, roles, settings, account deletion and export orchestration | Sign-ups | Personal |
| 3 | **Planning** | Plans, categories, wishlist, themes, goals, milestones, monthly/weekly plans, activities, habits, check-ins, progress snapshots | The planning engine (already written as pure code in `src/lib`), calendar, progress | Daily usage (busiest) | Personal |
| 4 | **Journal** | Prayers, reflections, gratitude, affirmations, values answers, exercises | Private writing. Encrypted at the field level, in its own database, and never readable by admin tools | Writing volume | **Highly sensitive** |
| 5 | **Content** | Journeys, scriptures, devotionals, translations | Serves journey content and the devotional library; mostly cached at the CDN | Reads (cheap) | Public |
| 6 | **Billing** | Billing plans, Stripe customers, subscriptions, promotions, comp grants, Stripe event log | Checkout, Customer Portal, webhooks, entitlements ("does this person have access?") | Sign-ups and renewals | Financial metadata, no card data |
| 7 | **Notifications** | Preferences, schedules, delivery log | Reminders, digests, celebrations; email (and later push); quiet hours per time zone | Number of users × messages | Personal (email address) |
| 8 | **Growth** | Referral codes, referrals, partners, campaigns, attributions, share links | Referral links, invitations, partner codes, share cards, campaign tracking | Marketing activity | Opt-in only |
| 9 | **Analytics & admin** | Daily metric rollups, cost entries, audit log | Business dashboard, support tools, audit trail | Fixed (nightly jobs) | Aggregates only, no private content |

### 3.3 How the pieces fit

```mermaid
flowchart TB
  U["Browser / installed app"] --> WEB["Web app & gateway<br/>(Next.js on Vercel + CDN)"]

  subgraph Services["Services on Google Cloud Run (scale to zero)"]
    ID["Identity"]
    PLAN["Planning"]
    JRN["Journal 🔒"]
    CON["Content"]
    BILL["Billing"]
    NOTE["Notifications"]
    GROW["Growth"]
    ADM["Analytics & admin"]
  end

  WEB -->|"REST + user token"| ID & PLAN & JRN & CON & BILL & GROW
  WEB -->|"staff only + MFA"| ADM

  BUS{{"Event bus<br/>(Google Pub/Sub)"}}
  ID & PLAN & JRN & BILL & GROW -- "publish events" --> BUS
  BUS -- "subscribe" --> NOTE & ADM & GROW & BILL

  subgraph Data["Data (each service owns its own)"]
    DB1[("Core Postgres (Supabase)<br/>schemas: identity, planning,<br/>billing, growth, notifications, analytics")]
    DB2[("Journal Postgres<br/>separate database, encrypted fields")]
    AUTH["Supabase Auth"]
  end

  ID --> AUTH
  ID & PLAN & BILL & GROW & NOTE & ADM --> DB1
  JRN --> DB2
  BILL <--> STRIPE["Stripe"]
  NOTE --> MAIL["Email provider"]
  CON --> CDN["CDN cache"]
```

### 3.4 Rules every service follows
- **Owns its data.** Each service has its own database schema and database login, and no service reads another's tables. Data from another service comes through its API or an event. This is what lets a service move to its own database later with no code changes elsewhere.
- **Starts cheap, splits when needed.** At launch, eight services share one managed Postgres cluster in separate schemas. **Journal gets its own database from day one** because it holds the most private content. A service moves to a dedicated database when it trips a scaling trigger (§7).
- **Stateless.** No service keeps user state in memory. Any copy can serve any request, so Cloud Run can add or remove copies automatically.
- **Verifies every request.** The gateway passes the user's sign-in token. Each service checks it independently (Supabase JWT keys) and applies its own authorization. Database row-level security remains as a second lock.
- **Talks in two ways.**
  - Direct API calls (REST/JSON) when the user is waiting for an answer.
  - Events when other services just need to know something happened. Each service writes outgoing events to an **outbox table** in the same transaction as its data change, and a relay publishes them. Events are never lost or sent for a change that didn't happen.
- **Handles repeats safely.** Every event and webhook carries an id, and receivers ignore ids they've already processed.
- **Documents its contract.** Each service publishes an OpenAPI description and event schemas in a shared `contracts` package. Contract tests in CI catch breaking changes before deploy.
- **Fails gracefully.** Timeouts, retries with backoff, and circuit breakers on every call. If a non-essential service (Growth, Notifications, Analytics) is down, planning still works. If Billing is briefly unreachable, the last known entitlement is used for up to 24 hours.

### 3.5 Key events

| Event | Published by | Used by |
| --- | --- | --- |
| `user.created` / `user.deleted` | Identity | Billing (customer), Notifications, Growth (attribution), Journal and Planning (delete data), Analytics |
| `subscription.changed` | Billing | Identity (access flag cache), Notifications (receipts, dunning), Growth (referral reward), Analytics |
| `goal.completed` / `milestone.completed` | Planning | Notifications (celebration), Growth (optional share card), Analytics |
| `activity.completed` | Planning | Analytics (activity counts only) |
| `reflection.saved` | Journal | Analytics (a count only, **never the text**) |
| `referral.converted` | Growth | Billing (apply credit), Analytics |
| `journey.changed` | Identity | Content cache, Notifications (wording of reminders) |

### 3.6 Code layout
One repository (a "monorepo") keeps everything consistent while each service deploys separately:

```
apps/web                 Next.js front end + gateway (today's app, moved here)
services/identity        services/planning    services/journal
services/content         services/billing     services/notifications
services/growth          services/analytics
packages/domain          planning rules shared by web and Planning (today's src/lib)
packages/content         journeys, scriptures (today's src/content)
packages/contracts       OpenAPI specs, event schemas, generated clients
packages/platform        auth check, logging, tracing, outbox, retry helpers
```

**Moving from today's app** (no big-bang rewrite):
1. Move the current app into `apps/web` and the pure planning code into `packages/domain`.
2. Build the new services (Billing, Notifications, Growth, Analytics) as services from the start.
3. Extract Journal next, because of privacy.
4. Then extract Planning and Identity behind the existing `Backend` interface, so the screens don't change.

Each step ships on its own and keeps all tests green.

## 4. Data architecture

### 4.1 Entity relationship diagram

Existing tables are unchanged. New tables (proposed) are marked ★.

```mermaid
erDiagram
  auth_users ||--|| profiles : has
  auth_users ||--o{ annual_plans : owns
  auth_users ||--o{ user_roles : "★ has"
  auth_users ||--o| billing_customers : "★ maps to Stripe"
  auth_users ||--o{ subscriptions : "★ has"
  auth_users ||--o{ referral_codes : "★ owns"
  auth_users ||--o{ referrals : "★ refers"
  auth_users ||--o{ notification_preferences : "★ sets"
  auth_users ||--o{ notification_deliveries : "★ receives"
  auth_users ||--o{ consents : "★ records"
  auth_users ||--o{ share_links : "★ creates"
  billing_plans ||--o{ subscriptions : "★ priced by"
  promotions ||--o{ subscriptions : "★ applied to"
  partners ||--o{ referral_codes : "★ issues"
  campaigns ||--o{ attributions : "★ tracks"
  auth_users ||--o| attributions : "★ first touch"

  annual_plans ||--o{ life_categories : contains
  annual_plans ||--o{ wishlist_items : contains
  annual_plans ||--o{ themes : contains
  annual_plans ||--o{ goals : contains
  annual_plans ||--|{ monthly_plans : "has 12"
  annual_plans ||--o{ weekly_plans : contains
  annual_plans ||--o{ accountability_partners : contains
  annual_plans ||--o{ prayers : contains
  annual_plans ||--o{ reflections : contains
  wishlist_items |o--o| goals : "converts to"
  goals ||--o{ goal_themes : tagged
  themes ||--o{ goal_themes : groups
  goals ||--o{ goal_months : "mapped to"
  goals ||--o{ milestones : "broken into"
  goals ||--o{ activities : "acted on by"
  milestones ||--o{ activities : "acted on by"
  activities ||--o{ activities : subtasks
  goals ||--o{ recurring_activities : habits
  goals ||--o{ progress_snapshots : "★ history"
  accountability_partners ||--o{ checkins : meets
  goals ||--o{ prayers : "prayed for"
  goals ||--o{ reflections : "reflected on"
  devotionals ||--o{ devotional_reads : "★ read by"
  auth_users ||--o{ audit_log : "★ actor"
```

### 4.2 Requirement → table mapping

| Requirement | Table(s) |
| --- | --- |
| User profiles, preferences | `profiles` (name, time zone, color mode, **journey**, locale★, reminder prefs) + `notification_preferences`★ |
| Subscriptions | `billing_customers`★, `subscriptions`★ (mirror of Stripe state), `billing_plans`★ (config), `promotions`★, `complimentary_grants`★ |
| Annual visions, planning years | `annual_plans` (one per user per year; unlimited years kept) |
| Life categories, themes, goals, milestones | `life_categories`, `themes`, `goal_themes`, `goals`, `milestones` |
| Monthly priorities | `monthly_plans` + `goal_months` (role primary/supporting) |
| Weekly plans, daily tasks, activities | `weekly_plans`, `activities` (daily tasks = activities with `scheduled_date`), `recurring_activities` |
| Progress tracking | Computed live today. Add `progress_snapshots`★ (weekly per-goal % for trends and summaries) |
| Prayer journals, reflections | `prayers`, `reflections` |
| Devotional content | `devotionals` (published, read-only), `devotional_reads`★ |
| Notifications | `notification_preferences`★, `notification_deliveries`★ (idempotency + audit), existing `notifications` (in-app dismissals) |
| Referrals | `referral_codes`★, `referrals`★, `partners`★ (churches, ministries, influencers), `attributions`★, `campaigns`★ |
| Admin, security | `user_roles`★, `audit_log`★, `stripe_events`★ (webhook idempotency), `app_config`★ (feature flags, trial days) |
| Business metrics | `metrics_daily`★ (rollups), `cost_entries`★ (manual or imported infrastructure and marketing spend) |

### 4.3 Key new tables (sketch)

```sql
create table billing_plans (            -- pricing without code changes
  id text primary key,                  -- 'monthly-usd', 'annual-usd', 'annual-gbp'…
  interval text check (interval in ('month','year')),
  currency char(3), unit_amount int,    -- cents, display only; Stripe is the source of truth
  stripe_price_id text not null, trial_days int not null default 7,
  region text, active boolean not null default true, sort int
);
create table subscriptions (
  id text primary key,                  -- Stripe subscription id
  user_id uuid not null references auth.users on delete cascade,
  plan_id text references billing_plans, status text not null,   -- trialing|active|past_due|canceled|unpaid|incomplete
  current_period_end timestamptz, cancel_at_period_end boolean, trial_end timestamptz,
  updated_from_event text, updated_at timestamptz default now()
);
create table complimentary_grants (user_id uuid, reason text, granted_by uuid, expires_at timestamptz);
create table stripe_events (id text primary key, type text, received_at timestamptz default now(), processed_at timestamptz);
create table referral_codes (code citext primary key, owner_user_id uuid, partner_id uuid, stripe_promotion_code text, active boolean);
create table referrals (id uuid primary key, code citext, referred_user_id uuid unique, status text, rewarded_at timestamptz);
create table audit_log (id bigserial primary key, actor uuid, action text, target_user uuid, reason text, meta jsonb, at timestamptz default now());
create view entitlements as            -- the one place access is decided
  select u.id as user_id,
    exists (select 1 from subscriptions s where s.user_id = u.id and s.status in ('trialing','active')
              or (s.status = 'past_due' and s.current_period_end > now() - interval '7 days'))
    or exists (select 1 from complimentary_grants g where g.user_id = u.id and (g.expires_at is null or g.expires_at > now()))
    as has_access
  from auth.users u;
```

### 4.4 Access patterns and indexes
- Every user table already has `user_id` and `(plan_id)` indexes. Add composite indexes that match the screens: `activities (user_id, scheduled_date)`, `goals (plan_id, priority_group, priority_rank)`, `reflections (plan_id, kind, period_key)`, `checkins (user_id, date)`, `notification_deliveries (user_id, created_at desc)`.
- **Pagination:** keyset pagination (`where (created_at, id) < ($1, $2) order by created_at desc, id desc limit 50`) for journals, reflections, activity lists and admin tables. No `offset` on large tables.
- **Scoped loading:** Home = today, this week and the current month. Calendar = the visible date range. Goal detail = one goal and its children. Past years load only when opened.
- **Connection pooling:** serverless functions use Supavisor in **transaction mode** (port 6543); migrations and long jobs use session mode.
- **Integrity:** keep FK cascades, `check` constraints and the plan-ownership trigger. Add `unique (user_id, year)` (exists) and unique Stripe ids.
- **Backups:** Supabase daily backups (Pro) and the **PITR add-on** from the 10k milestone (RPO ≤ 2 min). Run a quarterly restore drill into staging.
- **Retention:** data is never deleted when a subscription ends; it becomes read-only with export always available. Deletion happens only by user request (cascade), or by a retention policy you approve (for example, notify after 3 years of inactivity, then delete).
- **Growth:** ~0.3–1 MB per user-year including indexes. 1M users × 3 years ≈ 1–3 TB at the high end. Partition `activities` and `reflections` by year only if a single table passes ~500M rows. Plain indexes suffice until then.

---

## 5. Billing design (Stripe, test mode until 🔒 approved)

**Flow.**
1. Sign up.
2. The 7-day trial starts: a Stripe Checkout session in `subscription` mode with `trial_period_days` taken from `billing_plans`, and payment method collected up front (configurable).
3. Webhooks keep `subscriptions` current.
4. The app checks `entitlements.has_access` on the server.
5. "Manage billing" opens the **Customer Portal** (cancel, change monthly ↔ annual, update card, invoices).

| Requirement | How |
| --- | --- |
| Recurring payments, renewals | Stripe Billing subscriptions |
| Cancellations | Portal; `cancel_at_period_end`, so access continues to the end of the paid period |
| Failed payments | Smart Retries + dunning emails (Stripe), plus a 7-day `past_due` grace in `entitlements` and a gentle in-app banner |
| Promo codes, referral discounts | Stripe Coupons + Promotion Codes. Referral codes map to promotion codes. Partner codes carry a `partner_id` for revenue-share reporting. |
| Complimentary memberships | `complimentary_grants` (granted by an admin, audited); no Stripe needed |
| Upgrades, frequency changes | Portal with proration settings |
| Verified webhooks | `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)` in a Node runtime route |
| Idempotency | Insert into `stripe_events` first (primary key = event id). Duplicates no-op. Every Stripe API call sends an `Idempotency-Key`. |
| International | Stripe-supported cards and wallets (Apple Pay, Google Pay, Link), local methods where available, multi-currency prices per `billing_plans` row |
| Configurable pricing and trials | `billing_plans` + `app_config`; admin can toggle active prices. Stripe stays the source of truth for amounts. |
| No card storage | Only Stripe customer and subscription ids are stored |
| Data on expiry | Kept. The user sees a read-only state with export, and can resubscribe at any time. |

---

## 6. Capacity model

You were right not to equate registered users with concurrent users. Assumptions:

| Assumption | Value | Notes |
| --- | --- | --- |
| Paying share of registered | 50–65% | Paid-only product after the trial; non-payers are expired trials |
| MAU / paying | 70% | Planning apps dip mid-year |
| DAU / MAU | 30% (60% in the first two weeks of January) | January is the stress case |
| Peak hour share of DAU | 15% | Mornings and Sunday evenings, spread across time zones |
| Session | 6 min, ~1 API request per 8 s while active | Mostly reads |
| Read : write | 85 : 15 | Checkbox toggles and autosave are the writes |

| Milestone | Registered | DAU (normal → January) | Peak concurrent (Jan) | Peak API RPS (Jan) |
| --- | --- | --- | --- | --- |
| M1 | 100 | 20 → 40 | ~5 | < 1 |
| M2 | 1,000 | 200 → 400 | ~10 | ~2 |
| M3 | 10,000 | 2k → 4k | ~60 | ~10 |
| M4 | 100,000 | 20k → 40k | ~600 | ~80 |
| M5 | 1M paying (~1.7M registered) | 210k → 420k | ~6,000 | **~800 (design for 2,500)** |

The January ×3 safety factor is built into the "design for" number at M5. Most reads are cacheable per user (React Query + `stale-while-revalidate`) or fully static (marketing pages, content, journeys).

---

## 7. Milestones: infrastructure, costs and scaling triggers

Costs are **monthly estimates at 2025 list prices** for the microservices design, excluding Stripe fees (shown separately) and staff. Verify prices before purchasing. Revenue assumes 60% paying and a 50/50 monthly/annual mix (blended net ≈ $3.45 per payer per month).

| | M1 · 100 | M2 · 1k | M3 · 10k | M4 · 100k | M5 · 1M paying |
| --- | --- | --- | --- | --- | --- |
| **Web front end** (Vercel) | Pro $20 | Pro $20 | Pro + usage ≈ $40 | ≈ $150–400 | Enterprise (quote) ≈ $2–5k |
| **Services** (Cloud Run, 8 services) | ≈ $10–40 (mostly free tier; 1 warm copy of Planning) | ≈ $40–80 | ≈ $150–300 | ≈ $1–2k | ≈ $8–15k |
| **Event bus + scheduler** (Pub/Sub) | Free tier | Free tier | ≈ $5–15 | ≈ $50–150 | ≈ $500–1,500 |
| **Databases** | Core Supabase Pro $25 + Journal project $10–25 | ≈ $35–50 | ≈ $150–250 incl. PITR | ≈ $800–1,500 (bigger compute, replica, PITR, Journal on its own compute) | ≈ $8–14k (dedicated clusters for Planning and Journal, replicas) |
| **Email** | Free tier | Free–$20 | $20–90 | SES ≈ $125 | SES ≈ $1,000 |
| **Monitoring & tracing** (Sentry + Grafana Cloud/OpenTelemetry) | Free tiers | Free tiers | ≈ $50–100 | ≈ $300–600 | ≈ $2–4k |
| **Secrets, gateway, rate limits, other** | ≈ $5–10 | ≈ $10 | ≈ $30–50 | ≈ $100–200 | ≈ $1–2k |
| **Total infra / month** | **≈ $100–150** | **≈ $150–250** | **≈ $450–850** | **≈ $2.5–5k** | **≈ $22–43k** |
| Monolith design, for comparison | ≈ $50 | ≈ $70 | ≈ $250–350 | ≈ $1–1.8k | ≈ $10–20k |
| Est. paying users | 60 | 600 | 6,000 | 60,000 | 1,000,000 |
| Net revenue / month | ≈ $210 | ≈ $2.1k | ≈ $21k | ≈ $207k | ≈ $3.45M |
| Infra as % of net | ~50–70% | ~7–12% | ~2–4% | ~1.2–2.4% | ~0.6–1.2% |

Microservices roughly **double infrastructure cost at every stage** and add engineering and operations time (more deploys, monitoring and on-call). Infrastructure still stays a small share of revenue from about 1,000 users onward. The expensive stretch is the first few hundred customers.

**Scaling triggers** (move to the next column when any of these holds for 7 days):
- Database CPU over 60% at peak, or p95 query over 100 ms on hot queries (also the trigger to give that service its own database)
- A service uses over 70% of its Cloud Run instance limit, or its p95 latency is over 300 ms
- Active connections over 70% of the pool
- Database size over 70% of the plan
- API p95 over 400 ms
- Error rate over 0.5%
- Email volume over 80% of the plan
- January load test fails the targets in §9

Budget alerts: Vercel Spend Management, a Supabase spend cap / usage alerts, AWS Budgets (SES), and Stripe radar for fraud spikes. `cost_entries` feeds actual costs into the admin dashboard.

---

## 8. Security & privacy

| Control | Implementation |
| --- | --- |
| Secure auth | Supabase Auth: email + password with **email verification**, password reset, optional Google and Apple OAuth, leaked-password protection, optional MFA for admins (required for staff) |
| Server-side authorization | `requireUser()` / `requireRole()` in every server action and route. RLS on every table as defense in depth. |
| RBAC | `user_roles` (`support`, `admin`, `owner`). Admin routes under `/admin` require a role and MFA. |
| Data isolation | RLS `user_id = auth.uid()` (in place), plan-ownership trigger (in place), `scripts/verify-rls.mjs` in CI against staging |
| Private content | Journals, prayers, reflections and goals are never in analytics, logs, emails or the admin UI. Support can see metadata only. Content access requires a **break-glass request with written justification**, is time-boxed, and writes to `audit_log`. |
| Optional field encryption | From M4, consider envelope encryption (pgsodium / app-level AES-GCM) for `prayers.body` and `reflections.body/answers`. Tradeoff: no server-side search over that content. |
| Rate limiting | Per-IP and per-user token buckets (Upstash or Vercel WAF) on auth, checkout, invitation, share and export endpoints |
| Web vulnerabilities | Strict CSP, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` (partly in place), zod validation server-side, parameterized queries only, no `dangerouslySetInnerHTML` with user content, CSRF protection via same-site cookies and server-action origin checks |
| Secrets | Vercel and Supabase encrypted env vars per environment. Service-role and Stripe secret keys are server-only, rotated yearly. |
| Encryption | TLS 1.2+ everywhere. AES-256 at rest (Supabase/AWS). |
| Webhooks | Stripe signature verification and idempotency table |
| Privacy rights | Export (JSON today; add CSV/PDF), deletion (cascade; Stripe customer deleted, invoices retained as tax law requires), consent records, DPA with every processor, privacy policy and ToS (🔒 legal review) |
| Card data | Never stored. Stripe Checkout and the Portal are hosted pages (SAQ A). |

**Top risks**

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Misconfigured RLS on a new table | Medium | Severe (private journals) | Migration lint: every table must enable RLS, plus an RLS test suite in CI |
| Service-role key leak | Low | Severe | Server-only module, secret scanning, rotation runbook |
| Webhook replay or out-of-order events | Medium | Wrong access state | Idempotency table; always re-fetch the subscription from Stripe on event |
| Support staff browsing content | Low | Severe trust loss | No content in the admin UI; break-glass with audit |
| Account takeover | Medium | High | Email verification, rate limits, breached-password check, MFA option |
| Over-sharing via share links | Medium | Medium | Opt-in per item, preview before sharing, revocable links, no journal content shareable |

---

## 9. Performance & reliability targets

| Metric | Target |
| --- | --- |
| LCP (p75, mid-range Android on 4G) | ≤ 2.5 s |
| INP (p75) | ≤ 200 ms |
| First-load JS per route | ≤ 170 KB gzip (currently ~210–230 KB) |
| API p95 | reads ≤ 300 ms, writes ≤ 500 ms |
| Error rate (5xx + client exceptions) | < 0.5% of requests |
| Availability | 99.9% monthly (≈ 43 min downtime), measured by external uptime checks |
| RPO / RTO | ≤ 5 min (PITR) / ≤ 4 h |

**Load-testing strategy** (k6 against staging with production-sized synthetic data):
1. **Steady state** at the milestone's normal peak RPS, 85/15 read/write, for 30 minutes.
2. **January 1 spike**: ramp to 3× peak over 10 minutes and hold for 1 hour. Include onboarding, the wishlist burst (many inserts) and Build My Good Year.
3. **Renewal storm**: replay 10× the expected webhook rate (annual renewals cluster in January).
4. **Reminder fan-out**: enqueue a day's emails for the biggest time-zone band and confirm drain time is under 15 minutes.
5. **Soak**: 6 hours at normal load (leaks, connection exhaustion).

**Likely bottlenecks:** full-plan loads (fix with scoped queries), serverless connection storms (fix with transaction pooling), webhook bursts (handled by the queue and idempotency), time-zone-batched reminders (handled by the queue), and analytics on primary tables (handled by `metrics_daily` and the read replica).

**Graceful degradation:** autosave queues writes and retries with backoff (partly in place: serialized writes and rollback). Cached reads keep the planner usable during an API blip. Billing outages never lock users out mid-period; entitlement is cached for 24 hours.

---

## 10. Global readiness
- **Time zones:** each user's zone is stored and "today" is computed in it (in place). Jobs run per time-zone band.
- **Formatting:** `Intl` for dates and numbers (in place). Currency is formatted from `billing_plans.currency`.
- **Translations:** `next-intl` with per-locale catalogs. Journey content becomes `content/journeys/<id>/<locale>.ts`, falling back to English.
- **Regional pricing:** additional `billing_plans` rows per region and currency, chosen by billing country. No code change.
- **Accessibility:** WCAG 2.2 AA (in place: keyboard drag alternatives, labels, focus, contrast). Add automated axe checks in CI.

---

## 11. Growth & retention
- **Referrals:** each user gets a code and link (`/r/CODE`). The first-party attribution cookie and UTM parameters are captured at sign-up (`attributions`). The referred user gets a trial extension or discount (Stripe promotion code); the referrer gets a credit once the first payment clears (webhook).
- **Partners** (churches, ministries, influencers): `partners` with codes, landing pages `/p/[slug]`, and a revenue-share report.
- **Invitations:** invite an accountability partner by email, sent only when the user clicks send, never automatically.
- **Shareable achievements:** opt-in share cards for a completed goal or a year in review. Server-rendered OG images. The user sees and approves exactly what's public. Revocable.
- **Landing pages, campaigns, SEO:** static marketing pages (`/`, `/faith`, `/purpose`, `/pricing`, `/books`) with metadata, sitemap and structured data. Campaign codes map to `campaigns`.
- **Book and devotional promotion:** a store or links section in the devotional library (content-managed).
- **Email marketing:** separate `marketing` consent (off by default). Sync consented contacts only to the email provider's audience.
- **Retention:** daily activity digest (opt-in), Sunday weekly review, last-week-of-month planning, end-of-month reflection, goal completion celebration, personalized monthly summary from `progress_snapshots`, and a December year-in-review with a **carry-forward wizard** that copies unfinished goals into next year's plan (history stays intact). Every type has a frequency control and an off switch. Essential emails (billing, security) are separate.

---

## 12. Admin & business dashboard

Aggregates only, computed nightly into `metrics_daily` (plus live counts where cheap). **A metric with no data source shows "Not available", never an estimate.**

| Metric | Definition | Source |
| --- | --- | --- |
| Registered users | Count of `auth.users` not deleted | DB |
| Active subscribers | Users with `subscriptions.status = 'active'` (paid, past trial) | Stripe mirror |
| Trial users | `status = 'trialing'` | Stripe mirror |
| MRR | Σ monthly-normalized amount of active subscriptions (annual ÷ 12), after discounts, excluding tax | Stripe mirror |
| ARR | MRR × 12 | derived |
| Revenue by plan | MRR split by `billing_plans.interval` and currency | Stripe mirror |
| Trial → paid conversion | Trials started in a cohort that reached a first paid invoice ÷ trials started | Stripe events |
| Churn (logo, monthly) | Subscribers lost in the month ÷ subscribers at the start of the month | Stripe mirror |
| Revenue churn | MRR lost (cancellations + contractions) ÷ starting MRR | Stripe mirror |
| DAU / MAU | Distinct users with ≥ 1 authenticated request on the day / last 30 days | `user_activity_daily` (one row per user-day, no content) |
| Retention | % of a sign-up cohort active in week N / month N | `user_activity_daily` |
| Referral conversions | Referred sign-ups reaching a first paid invoice ÷ referred sign-ups | `referrals` + Stripe |
| ARPU | Net revenue ÷ paying users (month) | Stripe balance transactions |
| Payment processing costs | Σ Stripe fees from balance transactions | Stripe |
| Infrastructure costs | Σ `cost_entries` for the month (manual or imported invoices) | Manual or imported |
| CAC | Marketing spend (`cost_entries`, category marketing) ÷ new paying customers | **Not available until spend is entered** |
| Gross margin | (Net revenue − processing − infrastructure − third-party API) ÷ net revenue | derived |
| LTV | ARPU × gross margin ÷ monthly revenue churn | derived; hidden until 3 months of churn data exist |

---

## 13. Environments & delivery

| Environment | App | Database | Stripe | Email |
| --- | --- | --- | --- | --- |
| Local | `docker compose up` (all services + Pub/Sub emulator) or `npm run dev` for the web app alone | Docker Postgres | test mode | console / Mailpit |
| Staging | Vercel preview + Cloud Run staging project | Separate Supabase projects | **test mode** | sandbox domain |
| Production | Vercel production + Cloud Run production project | Supabase production (PITR) | test mode → **live only after 🔒 approval** | verified domain |

- **CI (GitHub Actions):** builds and tests **only the services a change touches** (Turborepo). Steps: typecheck → unit tests → contract tests against `packages/contracts` → container build and vulnerability scan → per-service migration dry run → Playwright e2e against the full stack in Docker → deploy previews. Protected `main` requires green checks.
- **Per-service deploys:** each service has its own container image, version and migrations. A change to Billing never redeploys Planning. Cloud Run sends a small share of traffic to a new version first (canary), then shifts the rest.
- **Tracing:** OpenTelemetry traces follow one request across the gateway, services and events, so a slow or failed step is visible end to end.
- **CD:** Vercel deploys previews per PR. Production deploys on merge to `main`. Migrations run in CI against staging automatically and against production with a manual approval step.
- **Rollback:** Vercel instant rollback for the web app; Cloud Run reverts a service to its previous revision in one command. Database migrations are forward-only and backward-compatible (expand → migrate → contract), so the previous app version keeps working. PITR is the last resort.
- **Monitoring:** Sentry (errors, performance), Vercel analytics (Web Vitals), Supabase reports and alerts, uptime checks, Stripe webhook failure alerts.
- **Disaster recovery runbook:** restore PITR to a new project → point env vars → verify RLS suite → reopen. Rehearse quarterly.

---

## 14. Phased roadmap & acceptance criteria

| Phase | Scope | Acceptance criteria |
| --- | --- | --- |
| **P0 · MVP** (done) | Planning engine, journeys, branding, tests | 28 unit + 6 e2e tests green; acceptance criteria in README |
| **P1 · Platform & foundation** | Monorepo (`apps/web`, `packages/domain`, `packages/content`, `packages/contracts`, `packages/platform`), Google Cloud project 🔒, Pub/Sub + outbox relay, OpenTelemetry tracing, staging/prod Supabase projects 🔒, Vercel project 🔒, CI pipeline, Sentry, server actions for writes, route-scoped queries + pagination, email verification / reset / Google + Apple OAuth, roles + audit log, rate limits, CSP, Storage for images, Demo Mode dev-only | The web app runs from the monorepo with all existing tests green. A sample event travels service → bus → service with a trace visible end to end. No page loads more than its screen needs (Home ≤ 1 month of activities). All writes pass server authorization. RLS suite green in CI. Lighthouse mobile ≥ 90 on Home. Zero high findings in a security review. |
| **P2 · Billing service (test mode)** | Billing as its own service: `billing_plans`, Checkout, Portal, webhooks + idempotency, entitlements, 7-day trial, promo codes, comp grants, referral discounts, paywall that never deletes data | A user can trial, subscribe monthly or annually, switch, cancel and resubscribe in Stripe test mode. A failed card enters `past_due` with grace. Duplicate webhooks don't double-apply. Price and trial changes need no deploy. |
| **P3 · Notifications service & Journal extraction** | Notifications as its own service; Journal moved to its own service and database with field encryption; provider 🔒, queue + cron, preferences UI, digests, weekly review, monthly planning, celebrations, carry-forward wizard | Journal content is unreadable without the Journal service and never appears in logs or events. Each type can be turned off. Sends are idempotent per user per period. Quiet hours respected per time zone. Marketing mail only with consent. |
| **P4 · Growth service** | Referral links and attribution, partners, invitations, share cards, landing pages, SEO, campaigns | A referred sign-up is attributed and rewarded after first payment. A share link shows only opted-in fields and can be revoked. Marketing pages score ≥ 95 SEO in Lighthouse. |
| **P5 · Analytics & admin service; Planning + Identity extraction** | `/admin` with MFA, metrics with definitions, `metrics_daily`, cost entries, budget alerts | The web app reads all planning data through the Planning service, and no service reads another's tables. Every metric shows its definition and source. Unavailable metrics say so. No private content visible. Every admin action is audited. |
| **P6 · Global & scale** | i18n, regional prices, performance budget, load tests per §9, read replica, partition review | January spike test passes at the M4 design load. JS budget met. A second locale ships with no code changes outside catalogs. |

## 15. Approvals needed from you 🔒
0. Google Cloud account for the services (Cloud Run, Pub/Sub, Secret Manager), with budget alerts set before anything runs.
1. Create the paid accounts: Vercel Pro, Supabase Pro (staging + production), email provider, Sentry, domain.
2. Stripe account setup (business details, tax settings), and later the switch from test mode to **live mode**.
3. Final pricing confirmation ($5 / $29.99, 7-day trial, card required for trial: yes/no).
4. Legal: Terms of Service, Privacy Policy, refund policy, data processing agreements.
5. Data-retention policy for long-inactive accounts.
6. Whether to offer Google and Apple sign-in at launch.
7. Any AI features in the future (with budget caps).

---

## 16. Decision record: microservices

- **Decision:** build The Good Year as microservices (owner's decision, 30 Nov 2026), replacing the earlier modular-monolith recommendation.
- **Why:** independent scaling and deployment per area, failures contained to one service, and the strongest possible isolation for private journal content.
- **Tradeoffs accepted:**
  - About 2× infrastructure cost at every milestone (§7).
  - More engineering and operations work: monitoring, tracing, contracts, on-call.
  - Slower feature work early on.
- **How we keep it affordable:**
  - Scale-to-zero hosting, so idle services cost almost nothing.
  - Shared database cluster with one schema per service until a service needs its own.
  - One repository with shared tooling.
  - Free tiers wherever possible.
  - Budget alerts set before launch.
- **What doesn't change:** the user experience, branding, the two journeys, the data model's meaning, pricing, privacy rules, and every acceptance test.

