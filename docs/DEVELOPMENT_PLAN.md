# Development plan

## How Rooted was built

Work went in vertical slices, with the database first in each one. A feature was finished
only when all of the following were in place:
- its schema, RLS and functions were applied;
- its Server Actions and UI worked;
- it had tests at the right level;
- type checking and lint passed.

| Phase | Scope | Status |
| --- | --- | --- |
| 0. Foundations | Next.js 16 app, design tokens (palette, Lora and Inter), shadcn/ui, Supabase clients, `proxy.ts`, environment handling | Done |
| 1. Database | Schema, enums, RLS, column grants, private helpers, reference data, FK indexes | Done |
| 2. Accounts | Register, verify, sign in and out, reset, profile, photo, preferences, password change, deletion | Done |
| 3. Onboarding | Seven-step wizard with automatic group placement | Done |
| 4. Bible | Reader, search, saved verses, studies with reflections, reading plans, verse of the day, BSB and KJV import | Done |
| 5. Habits | Built-in and custom habits, check-ins, streaks, charts | Done |
| 6. Journal | Private journal | Done |
| 7. Points and progress | Ledger, rules, achievements, progress page, opt-in group leaderboard | Done |
| 8. Groups | Allocation, rebalancing, membership history, audit | Done |
| 9. Leadership | Fair weekly rotation, decline and replacement, overrides, cron | Done |
| 10. Prayer | Private and group requests, praying, encouragement, answered | Done |
| 11. Community | Posts, comments, reactions, announcements, sessions, attendance, moderation | Done |
| 12. Notifications | In-app notifications and local-time reminders | Done |
| 13. Administration | Overview, members, groups, leadership, content, moderation, settings, audit | Done |
| 14. Hardening | Error boundaries, loading states, CSP, avatar URL restriction, accessibility review, write-path tests | Done |
| 15. Documentation | This folder | Done |
| 16. Email and push reminders | Per-category email and push choices, delivery queue, SMTP and Web Push sender, one-click unsubscribe | Done |
| 17. Installable app | Manifest, icons, service worker, offline page, install guidance for Android and iOS | Done |
| 18. Android app | Standalone APK with its own web view, signing, asset links, one-command build, emulator checks | Done |

## Roadmap

These are ordered by value to a church community. None are started.

1. **Prayer chains and answered-prayer stories.** Let members share an answered prayer with the group as an encouragement post.
2. **Session calendar export.** iCal feed per group for meetings and leadership weeks.
3. **Offline reading.** Cache the current reading-plan passage and today's study in the service worker, so they open without a connection.
4. **Phone notifications in the Android app, and store listings.** Add Firebase Cloud Messaging so the app can show reminders as phone notifications (needs a Firebase project). Publish the app on Google Play (needs a developer account and Play App Signing). An iPhone App Store app would need a native wrapper such as Capacitor and native push, so do it only if store presence matters to the community.
5. **More translations.** Licensed modern translations through a `BibleProvider` that calls an API, with caching that follows the licence.
6. **Multi-church support.** Organisations above groups, with administrators scoped to one organisation.
7. **Localisation.** Extract the interface strings; start with Swahili, French and Spanish.
8. **Error monitoring and product analytics.** Privacy-respecting and opt-in, with no journal or prayer content ever collected.

## Working agreements

- Business rules belong in the database. The UI never calculates points, placement or rotation.
- Every new table gets RLS and explicit column grants in the same migration. Every new write gets a line in `tests/integration/write-paths.test.ts`.
- Never add the service-role key. If something seems to need it, write a `SECURITY DEFINER` function that checks the caller instead.
- Keep the tone encouraging. Copy for missed days, empty states and errors should invite, never scold.
