# Testing

Rooted is tested at four levels. The unit and component tests need nothing but Node. The
others run against a real Supabase project seeded with development data. There is no mock
authentication or mock database.

| Level | Tool | Location | Needs |
| --- | --- | --- | --- |
| Unit and component | Vitest, React Testing Library (jsdom) | `tests/unit`, `tests/components` | Nothing |
| Integration (RLS and rules) | Vitest (node) and supabase-js | `tests/integration` | Seeded project, `TEST_USER_PASSWORD` |
| Database | PL/pgSQL test block | `supabase/tests/database.test.sql` | Seeded project, SQL access |
| End-to-end | Playwright (desktop Chrome, Pixel 7) | `e2e/` | Seeded project, `TEST_USER_PASSWORD`, dev server |

## Setting up test data

1. Apply all migrations and import the BSB text (see [DEPLOYMENT.md](DEPLOYMENT.md)).
2. Run `supabase/seed/dev_seed.sql` in the SQL editor, with `set rooted.seed_password = '<TEST_USER_PASSWORD>';` (your value from `.env.local`) as the first line. The password is never stored in the file. The seed creates two groups, Cornerstone and Living Water, and twelve accounts on the reserved `@rooted.test` domain:

   | Email | Role in tests |
   | --- | --- |
   | `member@rooted.test` | Grace, a member of Cornerstone |
   | `leader@rooted.test` | Daniel, Cornerstone's group leader |
   | `other@rooted.test` | Samuel, a member of Living Water |
   | `admin@rooted.test` | Administrator |
   | `newbie@rooted.test` | Not yet onboarded |
   | Seven more accounts | Group members |

3. Put the seed's password in `.env.local` as `TEST_USER_PASSWORD`. Never use these accounts in production. Remove them with `supabase/seed/dev_cleanup.sql` before launch.

## Running

```bash
npm test                    # unit and component tests
npm run test:integration    # RLS, privacy and write paths (sequential, 30 s timeout)
npm run test:e2e            # starts `npm run dev` if nothing is listening on :3000
npm run lint && npm run typecheck && npm run build
```

The database test runs as the `postgres` role:

```bash
psql "$DATABASE_URL" -f supabase/tests/database.test.sql
```

You can also paste it into the SQL editor. It always ends with an exception, so every
change rolls back. Success is the message `ROOTED_DB_TESTS_PASSED (25 checks)`. Any other
message names the check that failed.

## What is covered

**Unit and component (9 files, 81 tests).**
- Streak calculation and dates (Monday weeks, timezones).
- Bible reference parsing and formatting.
- Zod schemas.
- Helpers: safe redirects, error mapping, `runAction`, formatting.
- The avatar URL guard.
- The Android asset links file (website): lists the configured package and fingerprints, and nothing when values are missing or malformed.
- Email and push content: HTML escaping, same-site links only, the unsubscribe link and text version, short push payloads, the push endpoint allowlist, and unsubscribe tokens (tampering, wrong member or category).
- The delivery step with fake transports: channels that are not configured are skipped, one-click unsubscribe headers are set, SMTP failures are retried, devices reported gone are dropped, and endpoints outside the allowlist are never contacted.
- Shared components: password input, choice chips, field, empty state, passage field.

**Integration (4 files, 50 tests).**
- `privacy.test.ts`:
  - Journals are owner-only (group mates, other members and administrators get nothing). Administrators cannot change or delete them, and they cannot be created for someone else.
  - Private and group prayer visibility.
  - Members cannot write points, roles or their own status.
  - Other groups and their members are hidden.
  - Administrator functions refuse members and never return journal text.
  - The anonymous role sees nothing.
- `rules.test.ts`:
  - Habit points are awarded at most once a day and reversed on uncheck.
  - The check-in window is today and the previous six days.
  - A study completes only with a reflection.
  - Leadership assignments in another group are refused.
- `write-paths.test.ts`: every direct table write and RPC the app performs, as the role that performs it. This covers:
  - profile, preferences (including timezone validation), notification preferences, leadership availability and avatar URL rules;
  - habits, study notes, saved verses and reading plans;
  - the prayer lifecycle;
  - posts, comments, reactions, reporting and moderation;
  - announcements, group details, and sessions with attendance;
  - notifications;
  - administrator content and settings writes, and members being refused them.
- `delivery.test.ts`: the real email and push pipeline against the database. Only the last
  network hop is replaced: SMTP and the push service are capture functions, so nothing
  leaves the machine. It needs `NOTIFICATION_WORKER_SECRET` and the VAPID keys in
  `.env.local` (`npm run notifications:setup`) and is skipped without them.
  - A member chooses email and push. Devices register only on known push services with valid keys. Members see only their own devices and cannot insert one directly.
  - The worker functions refuse signed-in members and a wrong secret.
  - A real notification (a group mate praying for a request) is queued, claimed, rendered, encrypted with the project's VAPID keys (`aes128gcm`), recorded as sent and never sent twice.
  - A device the push service reports gone is deleted. An unsubscribe turns email off for that category.

**Database (25 checks).**
- Rebalancing: balances groups, never moves leaders, is idempotent.
- Allocation: picks the smallest group, respects capacity, is idempotent, skips suspended members.
- Rotation:
  - everyone leads before anyone repeats, in a stable order, never two weeks in a row;
  - it is idempotent;
  - a declined week goes to someone else, and opted-out or excluded members are skipped;
  - the last eligible member may lead consecutive weeks;
  - week starts must be Mondays.
- Accounts: a new account gets its profile and roles. Suspension bans sign-in and restoring lifts the ban. The only administrator cannot delete their account. Self-deletion removes everything, including devices and pending deliveries. These run as the `authenticated` role with JWT claims.
- Delivery queue: a notification is queued for exactly the channels the member chose, and for none they turned off.

**End-to-end (33 tests plus 3 sign-in setup steps).**
- Authentication: redirects, errors, validation, sign-out, open-redirect refusal. Sign-in redirects are never cached, and Back after signing in returns to the app instead of looping.
- Onboarding through to group placement.
- Member flows: home, navigation, habit check-in and undo, journal, prayer, Scripture search, profile photo upload and removal.
- Group leader tools.
- Administrator flows: overview, every section, member page without journal access, settings toggle, passage field, group create, edit, archive and audit, duplicate names.
- Installable app: manifest, icons, service worker registration, and offline navigation showing the offline page with its icon.
- Notification settings: a Push choice is saved, stays shown and survives a reload. Push is turned on and off for the device; the device appears in and leaves the database. Headless Chromium has no push service, so this test replaces the permission prompt and `PushManager` with one that returns a subscription with real keys. Everything after that is the real app.
- Mobile: bottom navigation and More sheet, and no sideways scrolling. On an iPhone, the home screen steps show, can be dismissed, and the push card explains that iOS needs the app on the home screen. Inside the Android app (its user agent token), install tips are hidden and the push card explains the app has no phone notifications.

## Offline app and Android APK

`npm test` includes `tests/offline/offline-logic.test.ts`: streaks, Bible search matching,
backup validation, the PIN hash and check, and verse quotation marks.

The built offline app (`npm run offline:build`, then `npx vite preview --config offline/vite.config.ts`)
is smoke-tested with Playwright in a phone-sized window, with every request outside the app's
own origin blocked: setup with a PIN, every page, a habit toggle, the Bible reader and search,
locking on reload, and re-lock after more than 60 seconds in the background (not after 30).

The release APK is checked on an emulator in airplane mode: it lists no permissions, first
launch and setup, home, Bible, the More sheet, profile, saving a backup through Android's save
screen, erasing the app data and restoring that backup, PIN lock and unlock, and re-lock after
66 seconds in the background. See [OFFLINE_APP.md](OFFLINE_APP.md#testing).

## Cleaning up after test runs

Most tests restore what they change. Some leave rows that members are not allowed to
delete, or that need a reset:

| Script | When |
| --- | --- |
| `supabase/seed/integration_cleanup.sql` | After `npm run test:integration`. Removes `[integration]` sessions, reports, draft studies and plans, notifications sent to other members, and test push devices |
| `supabase/seed/reset_onboarding_test_user.sql` | After the onboarding e2e test, so it can run again |
| `supabase/seed/dev_cleanup.sql` followed by `dev_seed.sql` | To rebuild the development data from scratch. This deletes all `@rooted.test` accounts and the demo groups, including archived `E2E e2e-…` groups |

The audit log is append-only by design. Test activity stays in it.

## Rules for contributors

- Do not skip or delete a failing test to get a green build. Fix the cause.
- Do not use `any` to silence type errors.
- When you add a table write or an RPC to a Server Action, add it to `write-paths.test.ts` with the role that performs it.
- Report results honestly: say which suites you ran and their output.
