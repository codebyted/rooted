# Progress

Last updated: 12 December 2026.

## Status

All modules in the [product requirements](PRODUCT_REQUIREMENTS.md) are built, connected
to the live Supabase database, and covered by tests.

| Module | Status | Verified by |
| --- | --- | --- |
| Accounts (register, verify, sign in and out, reset, profile, photo, preferences, password, deletion) | Done | e2e `auth`, `member` (photo); DB test (suspension, deletion); integration `write-paths` |
| Onboarding (7 steps, automatic placement) | Done | e2e `onboarding` |
| Bible (reader, search, saved verses, studies, plans, verse of the day) | Done | e2e `member`; integration `rules`, `write-paths`; unit `bible` |
| Habits (built-in and custom, streaks, charts) | Done | e2e `member`; integration `rules`, `write-paths`; unit `streaks` |
| Journal (owner-only) | Done | e2e `member`; integration `privacy` |
| Points, achievements, leaderboard | Done | integration `rules`, `privacy` |
| Groups (allocation, rebalancing, administration) | Done | DB test; e2e `admin-groups` |
| Weekly leadership rotation | Done | DB test; integration `rules` |
| Prayer | Done | e2e `member`; integration `privacy`, `write-paths` |
| Community (posts, comments, reactions, announcements, sessions, attendance, moderation) | Done | integration `write-paths`; e2e `leader` |
| Notifications and reminders (in the app) | Done | integration `write-paths`; reminders run by pg_cron |
| Email and push reminders | Done | integration `delivery`; unit `notifications`; DB test (queue); e2e `notifications` |
| Installable app (Android, iPhone, iPad, desktop) | Done | e2e `notifications` (manifest, service worker), `mobile` (iPhone home screen steps) |
| Android app (offline APK, 13 December 2026) | Done | Unit `tests/offline` (20 tests); Playwright smoke test of the built offline app with all outside requests blocked; on an emulator in airplane mode: no permissions, setup, every main page, backup save, erase and restore, PIN lock, unlock and re-lock after 66 s in the background. See [OFFLINE_APP.md](OFFLINE_APP.md) |
| iPhone and iPad web app (offline, 16 December 2026) | Live at `https://rooted-offline.netlify.app` (Netlify site `rooted-offline`, public); not yet tried on a real iPhone | `tests/offline/pwa.test.ts` (6 tests); Chromium with outside requests blocked: install, all 167 files cached, offline reload, deep link and search, update prompt; emulated iPhone install hint and backup warning; on the live site: 167 files cached, offline reload and deep link. See [OFFLINE_APP.md](OFFLINE_APP.md#iphone-and-ipad) |
| Android app (earlier online build, own web view) | Replaced by the offline APK | Kept in history: launch without Chrome, sign-in, verified app links |
| Administration | Done | e2e `admin`, `admin-groups`; integration `privacy`, `write-paths` |
| Navigation (mobile bottom bar and More, desktop sidebar, admin navigation) | Done | e2e `member`, `mobile`, `admin` |
| Error, loading and 404 pages | Done | Page crawl of every route as each role |
| Documentation | Done | This folder |
| Hosting (Netlify, `https://rooted-bible-ijyz.netlify.app`) | Deployed 13 December 2026 against the existing Supabase project; the Android APK no longer depends on it (offline) | Deploy summary: Next.js runtime 5.16.11, one function, one edge function. Live checks wait on Netlify's team-login protection being turned off |

## Latest verification run (12 December 2026)

| Check | Result |
| --- | --- |
| `tsc --noEmit` | No errors |
| `eslint .` | No problems |
| `next build` | Succeeded, no warnings |
| Unit and component tests | 81 passed (9 files) |
| Integration tests | 50 passed (4 files) |
| Database test | `ROOTED_DB_TESTS_PASSED (25 checks)` |
| End-to-end tests | 32 passed (29 tests plus 3 sign-in setup steps; desktop and mobile) |
| Supabase security advisor | Only the accepted findings in [SECURITY.md](SECURITY.md) |
| Route crawl (anonymous, member, leader, administrator) | Every page returned 200 with no console errors. Unknown routes return the custom 404 |

## Defects found and fixed during verification

| Defect | Cause | Fix |
| --- | --- | --- |
| Creating a group (and changing a timezone) failed with "You don't have permission to do that." | The timezone validation trigger runs as the signed-in user and called a function that role could not execute | Migration `1000` grants it. The write-path test now covers every write |
| The onboarding welcome screen was skipped | Revalidating the whole layout re-rendered `/onboarding`, which redirected onboarded users | Removed that revalidation from `completeOnboarding` |
| A member could set their avatar to any external URL, exposing viewers' IP addresses | `avatar_url` was writable without a format check | CHECK constraint (migration `1100`), a render guard in `UserAvatar`, and a CSP `img-src` directive |
| Members could insert push devices directly, and the anonymous role could call device registration | Supabase's default grants on new tables and functions | Migration `1300` narrows them. Integration tests check both |
| A notification setting snapped back to its old value right after saving | The action did not refresh the page, so the optimistic value fell back to stale server data | `setNotificationChannel` now revalidates `/profile`. The e2e test checks the value stays |
| The first Android app (a Trusted Web Activity) closed at launch with "this app has a bug" | androidbrowserhelper 2.8.0 enables `ManageDataLauncherActivity` on every launch, and the manifest did not declare it | Fixed, then replaced: the app is now standalone (its own web view, no Chrome), with no third-party libraries |
| Back after signing in failed with "too many redirects" | The proxy's sign-in redirects had no `Cache-Control`. Browsers replay stored responses on Back, so a stored `/home -> /login` plus `/login -> /home` looped | Redirects in the proxy, `/auth/callback` and `/auth/signout` send `Cache-Control: no-store`. Two e2e tests in `auth` |
| The first Netlify deploy had no functions, so every dynamic page would fail | Uploaded (non-git) builds do not add Netlify's Next.js runtime automatically; the raw `.next` folder was published as static files | `netlify.toml` names `@netlify/plugin-nextjs` |
| The release APK grew from about 70 KB to 700 KB | Android Gradle Plugin 9 adds the Kotlin standard library to every app by default, though the app is plain Java | `android.builtInKotlin=false` in `android/gradle.properties` |
| Adding an `@offline` path alias to `vitest.config.mts` made every test suite fail with "failed to find the current suite" | Object-form aliases whose keys both start with `@` clashed in Vitest 5 | Regex aliases (`/^@offline\//`, `/^@\//`); all 101 tests pass |
| Verse of the day showed doubled closing quotation marks when the verse ends inside a speech | The card always wrapped the text in quotes | `lib/bible/quote.ts` adds them only when the text has none (website and offline app) |
| The offline page showed a broken icon | The service worker cached the icon but answered only page loads | It now serves the cached icon when the network fails. e2e test in `notifications` |

## Known limitations

- Email needs an SMTP provider and push needs VAPID keys (see [DEPLOYMENT.md](DEPLOYMENT.md)). Until they are set, those channels are hidden and reminders appear in the app only.
- On iPhone and iPad, push works only after adding the app to the home screen (an Apple rule, iOS 16.4 and later). The app shows the steps.
- The Android app is offline: each phone keeps its own data, and groups, shared prayer, discussions, the leadership rotation and reminders wait for sync. Data moves between phones only through backup files. A lost phone without a backup loses its data.
- The offline app's PIN locks the app but does not encrypt the data, and backup files are plain JSON.
- The Android APK is shared directly. Publishing it on Google Play needs a Play developer account (see [DEPLOYMENT.md](DEPLOYMENT.md#5-android-app-apk)). There is no iPhone App Store app; iPhones install the web app from Safari.
- The development seed has little activity history, so charts on a fresh install show their empty states until members take part.
- Translations are limited to public-domain texts (BSB and KJV).
- Error monitoring is not included. Error pages show a digest that matches server logs.
