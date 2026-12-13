# Architecture

## Overview

```mermaid
flowchart LR
  B[Browser] -->|HTML, RSC, Server Actions| N[Next.js server]
  B -->|avatar upload only| S[(Supabase Storage)]
  N -->|publishable key + user JWT| P[(Supabase Postgres + RLS)]
  N --> A[Supabase Auth]
  C[pg_cron] -->|hourly rotation, 15-min reminders| P
  C -->|every minute, when due: pg_net POST| D[/api/notifications/deliver/]
  D -->|publishable key + worker secret| P
  D -->|SMTP| M[Email provider]
  D -->|Web Push, encrypted| W[Browser push services]
  W --> B
```

Rooted is a server-rendered Next.js App Router application. Postgres is the source of
truth and the place where business rules are enforced. The Next.js server never holds
elevated database rights. It talks to Supabase with the publishable key and the signed-in
user's JWT, so Row Level Security applies to every query it makes.

## Request flow

1. **`proxy.ts`** (Next.js 16's replacement for middleware) refreshes the Supabase session cookie on every request. It sends signed-out visitors on protected paths to `/login?next=…` and keeps signed-in users out of the auth pages.
2. **Layouts** call `requireUser`, `requireMember` (signed in, active and onboarded) or `requireAdmin` from `lib/auth.ts`. These read the verified claims with `supabase.auth.getClaims()`, then load the viewer's profile and roles. A suspended account is sent to `/auth/signout?reason=suspended`.
3. **Server Components** read data through the request-scoped server client (`lib/supabase/server.ts`). Loaders that several pages share live in `lib/data/*` and are marked `server-only`.
4. **Server Actions** (`app/actions/*`) perform every change. Each action:
   - validates input with Zod (`lib/validation.ts`);
   - writes either directly, for owner-scoped tables with column grants, or through an RPC for anything privileged;
   - returns an `ActionResult` (`{ ok, data, message }` or `{ ok: false, error, fieldErrors }`);
   - revalidates the affected paths.

   `runAction` turns unexpected errors into a friendly message. `friendlyError` passes only intentional database messages through, using SQLSTATE 22023, P0001, P0002 and 42501. Other errors become a generic message, so internal details never reach the browser.
5. **Client components** handle interaction only: forms (React Hook Form with Zod), optimistic toggles and dialogs. They call Server Actions. They never write to the database directly. The single exception is avatar upload to Storage, which is limited by Storage policies to the member's own folder.

## Where business logic lives

| Concern | Location | Why |
| --- | --- | --- |
| Points, streaks, achievements | `private.award_points`, `reverse_points`, `check_achievements`, `participation_streak` | Members cannot write the ledger; at most one live award per user, rule and day |
| Habit check-ins | `public.set_habit_progress` | Enforces the allowed date window (today through six days back) and awards points |
| Group placement | `private.allocate_user` (advisory lock) | Simultaneous sign-ups cannot overfill a group |
| Rebalancing | `private.rebalance_groups` | Never moves leaders or members with upcoming duties |
| Leadership rotation | `private.rotate_group_leader`, `private.run_leadership_rotation` (pg_cron, hourly) | Fair, idempotent, per-group timezone |
| Sessions and attendance | `public.save_study_session`, `record_attendance`, `complete_study_session` | Only this week's leader or the group leader |
| Moderation | `public.report_content`, `moderate_content`, `resolve_report` | Group-scoped permissions |
| Admin operations | `public.admin_*` | Each calls `private.require_admin()` first and writes an audit entry |
| Reminders | `private.dispatch_reminders` (pg_cron, every 15 minutes) | Local-time delivery, de-duplicated per day |
| Email and push queue | `private.queue_notification_deliveries` trigger, `public.claim_notification_deliveries`, `complete_notification_deliveries` | Follows each member's per-category choices; each item is sent once and retried on failure |
| Audit trail | `private.audit` and `audit_row_change` triggers | Content, settings and group changes are recorded automatically |

The frontend never calculates placement, rotation or points. It only displays results.

## Email and push delivery

Every notification is a row in `notifications`, and appears in the app. Email and push
are extra channels on top:

1. An `AFTER INSERT` trigger queues a row in `private.notification_deliveries` for each
   channel the member chose for that category. Email needs a verified address. Push needs
   at least one registered device.
2. The `rooted-deliver-notifications` cron job runs every minute. When something is due, it
   calls the delivery route through pg_net (`private.trigger_delivery`).
3. `app/api/notifications/deliver/route.ts` runs `processDeliveries` from
   `lib/notifications/deliver.ts`:
   - it claims due rows with the worker secret;
   - it renders each email (`lib/notifications/content.ts`) or encrypts a push payload;
   - it sends through the transports in `lib/notifications/transports.ts` (nodemailer
     for SMTP, `web-push` for VAPID);
   - it reports each outcome back, and devices that are gone are deleted.

The sending code takes its transports as arguments, so the integration test runs the real
pipeline with capture functions in place of SMTP and the push service. Server-only
settings live in `lib/env.server.ts`. A channel whose settings are missing is hidden.

## Installable app

Rooted is a Progressive Web App, so it installs from the browser on Android, iPhone,
iPad and desktop with no app store.
- `app/manifest.ts` serves the manifest: standalone display, start page `/home`, and
  shortcuts to Today, Bible, Prayer and Journal.
- Icons are generated by `npm run icons` (`scripts/generate-icons.mjs`) into `public/icons`
  and `app/apple-icon.png`.
- `public/sw.js` is the service worker. It shows push notifications, opens the right page
  when one is tapped, and serves `public/offline.html` when a page cannot load. It
  caches nothing else, because every screen is personal.
- `components/pwa/service-worker-registrar.tsx` registers the worker and keeps the
  browser's install prompt.
- `components/pwa/install-app-card.tsx` offers "Install app", or the Share → Add to Home
  Screen steps on iPhone and iPad. On iOS, web push works only after installing.
- `components/notifications/push-device-card.tsx` turns push on or off for the current
  device. `push-sync.tsx` refreshes the device's subscription once a day.

## Android app

`android/` is a standalone, offline app with no third-party libraries. It carries its own copy
of Rooted (built from `offline/`) and needs no server, account or internet connection. Its one
screen, `MainActivity.java`, serves the bundled app from the APK at
`https://appassets.androidplatform.net` in the phone's web view, between the status and
navigation bars and above the keyboard. See [OFFLINE_APP.md](OFFLINE_APP.md) for how the
offline app reuses the website's components, stores data in IndexedDB, and what waits for sync.

- Only the APK's own files load inside the app. Links to other sites, `mailto:` and `tel:` open
  in the phone's browser or the matching app.
- Back goes to the previous page. File inputs open the phone's file picker (restore a backup).
- `window.RootedAndroid.saveFile` saves a backup through Android's "save to" screen.

`scripts/build-android.mjs` builds `offline/`, copies it into the app's assets, writes the
package name and version into `android/app.properties`, creates the signing key on the first
run, runs Gradle and copies the APK to `dist/`. Icons come from `npm run icons`.

## Authentication

Supabase Auth with email and password. Sign-up sends a verification email, and
`/auth/callback` exchanges the code for a session. Password reset uses the same callback,
then `/reset-password`. Signing out is a POST to `/auth/signout`. GET is accepted only for
the suspended and deleted redirects. Suspension sets `banned_until` on the auth user, so a
suspended member cannot sign in or refresh a token.

## Scripture

`lib/bible/provider.ts` defines a `BibleProvider` interface. The shipped
`DatabaseBibleProvider` reads public-domain translations stored in `bible_verses`. A
licensed API could be added behind the same interface. A provider must return an empty
result rather than invented text. References are parsed and formatted in
`lib/bible/references.ts`.

## UI structure

- `app/(auth)`: sign in, register, forgot password, check email, and email unsubscribe.
- `app/onboarding`: the seven-step wizard.
- `app/(app)`: the member area, with these sections:
  - home, bible, habits, journal, prayer, community, progress, notifications, profile.
  - The member shell is `components/app/app-shell.tsx`: a sidebar on large screens, and a bottom navigation with a "More" sheet on phones.
- `app/admin`: the administration area, with its own shell (`components/admin/admin-shell.tsx`) and navigation.
- Error boundaries:
  - `app/error.tsx`, `app/(app)/error.tsx` and `app/admin/error.tsx` show a reference code but no internals.
  - `app/global-error.tsx` handles failures in the root layout.
  - `app/not-found.tsx` serves 404s.
- Loading states: `app/(app)/loading.tsx` and `app/admin/loading.tsx`.
- Charts (`components/charts`) use one series colour and offer a "View as table" option. When there is no data yet they show a gentle empty state instead of a flat chart.

## Configuration

Configuration lives in environment variables (see `.env.example`). `NEXT_PUBLIC_*` values
are public by design. The email, push and worker settings are server-only and read
through `lib/env.server.ts`, which imports `server-only` so a client bundle cannot include
it. `TEST_USER_PASSWORD` is used only by the test suites.
`next.config.ts` sets security headers and a partial Content-Security-Policy, and limits
remote images to the project's Supabase storage.

## Rendering and caching

Every member screen is personal, so pages render per request. Cache Components are not
used. After a change, Server Actions call `revalidatePath` for the affected routes.
