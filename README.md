# Rooted

Rooted is a web app for Bible study, spiritual growth, prayer and small-group community.
Members read Scripture and follow studies and reading plans. They build gentle daily habits,
keep a private journal, and pray for one another in small groups. Groups are balanced
automatically, and the weekly study leader rotates fairly among the members.

The product name is configurable: set `NEXT_PUBLIC_APP_NAME` to rebrand.

## Features

- **Accounts.** Register, sign in, verify email, reset password, profile and photo, notification preferences, account deletion.
- **Onboarding.** Seven short steps (welcome, profile, interests, goals, rhythm, notifications, group placement).
- **Bible.** A reader for the public-domain BSB and KJV, full-text search, saved verses with notes, curated studies with reflection questions, and reading plans.
- **Habits.** Seven built-in spiritual habits plus custom ones, with streaks, weekly goals and charts. The language stays encouraging and never guilt-driven.
- **Journal.** Private to its owner. Administrators have no way to read it.
- **Prayer.** Private or group requests, "I'm praying" support, encouragement, and answered prayers.
- **Progress.** A server-side points ledger, achievements, and an opt-in group leaderboard that an administrator can switch off.
- **Groups.** Automatic balanced placement, a fair weekly leadership rotation (decline and replacement, overrides with a reason), sessions and attendance, discussions, announcements and moderation.
- **Notifications.** Reminders at each member's local time, in the app and optionally by email and push, chosen per category. Every email has a one-click unsubscribe.
- **Phones.** Mobile-first layout that installs from the browser as an app on Android, iPhone, iPad and desktop, with push notifications and an offline page. A standalone **offline** Android APK carries the whole personal side of Rooted (Bible, studies, plans, habits, journal, private prayer, progress) with no server, account or internet; see [docs/OFFLINE_APP.md](docs/OFFLINE_APP.md).
- **Administration.** Analytics, members, groups, leadership, content (studies, plans, verse of the day), moderation, settings and an audit log.

## Stack

Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind CSS 4 and shadcn/ui,
Lucide icons, Recharts, React Hook Form with Zod, and date-fns.
Supabase provides Postgres, Auth, Row Level Security, Storage, pg_cron and pg_net.
Email goes through any SMTP provider (nodemailer). Push uses Web Push with VAPID (web-push).
Testing uses Vitest, React Testing Library and Playwright.

## Quick start

Requirements: Node.js 20 or later, and a Supabase project.

```bash
npm install
cp .env.example .env.local        # fill in the Supabase URL and publishable key
```

1. Apply the migrations in `supabase/migrations/` in filename order. Use the Supabase CLI (`supabase db push`) or the SQL editor.
2. Import Scripture text: `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run bible:import -- BSB KJV`. See [docs/BIBLE_CONTENT.md](docs/BIBLE_CONTENT.md).
3. Make your first administrator. Register in the app, then run `select private.grant_admin_by_email('you@example.com');` in the SQL editor.
4. Optional, development only: run `supabase/seed/dev_seed.sql` to create demo groups and twelve `@rooted.test` accounts.
5. Optional: turn on email and push reminders. Run `npm run notifications:setup`, run the SQL line it prints, and add SMTP settings to `.env.local`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#4-email-and-push-reminders).
6. Start the app with `npm run dev` and open http://localhost:3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Route type generation and `tsc --noEmit` |
| `npm test` | Unit and component tests |
| `npm run test:integration` | RLS and business-rule tests against a seeded Supabase project |
| `npm run test:e2e` | Playwright end-to-end tests (desktop and mobile) |
| `npm run db:types` | Regenerate `lib/supabase/database.types.ts` |
| `npm run bible:import` | Import public-domain Bible text |
| `npm run notifications:setup` | Generate push keys and the delivery worker secret into an env file, and print the database setup line |
| `npm run icons` | Regenerate the app icons from the logo (web and Android) |
| `npm run android:build` | Build the signed offline Android APK into `dist/` (needs Android Studio) |
| `npm run offline:dev` | Run the offline app in a browser on port 5173 |
| `npm run offline:content` | Export Bible text, studies and plans for the offline app |

## Project layout

```
app/                 Routes: (auth), (app) member area, admin/, onboarding/, auth/ handlers
app/actions/         Server Actions, the only place the UI changes data
components/          UI by feature; components/ui holds the shadcn primitives
lib/                 Auth helpers, data loaders, validation, dates, Bible references, email and push delivery
public/              Service worker, offline page and app icons
android/             offline Android app (serves offline/ from the APK); the signing key in android/keystore/ stays private
offline/             the offline app: website components on IndexedDB, bundled content in offline/public/content
supabase/migrations/ Schema, RLS, functions, cron and starter content
supabase/seed/       Development seed and cleanup scripts
supabase/tests/      Database test for allocation, rotation, accounts and the delivery queue
tests/               Unit, component and integration tests
e2e/                 Playwright tests
docs/                Product, architecture, database, security, testing and deployment docs
```

## Documentation

- [Progress](docs/PROGRESS.md): what is built and verified
- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE_DESIGN.md), with the ERD
- [Security](docs/SECURITY.md)
- [Bible content](docs/BIBLE_CONTENT.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)

## Security in one paragraph

The browser and the server use only the Supabase publishable key, and no service-role key
exists anywhere in the code. Every table has Row Level Security. Privileged work runs in
database functions that check the caller's role. These include points, group placement,
leadership rotation and every administrator action, so none of it can be done from the browser.
Journal entries and private prayer requests are readable only by their owner. See
[docs/SECURITY.md](docs/SECURITY.md).
