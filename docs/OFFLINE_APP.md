# Offline app (Android APK and iPhone web app)

The Android app is a complete, offline Rooted. It needs no server, no account and no internet
connection, so it costs nothing to run and can be sent to anyone as a single APK file. The same
build also installs on an iPhone or iPad from Safari as a web app that works offline (see
[iPhone and iPad](#iphone-and-ipad)). Each
phone keeps its own data. Community features (groups, shared prayer, leadership rotation)
need a server and are shown as "coming with sync".

## What works offline

| Area | Offline app |
|---|---|
| Bible | BSB and KJV reader, search (phrases in quotes, word prefixes), saved verses with notes |
| Studies and plans | All published studies with reflection notes; reading plans with start, pause, resume, restart and progress |
| Verse of the day, today's study | Same daily rotation as the website |
| Habits | Seven built-in habits plus custom ones, the last seven days editable, streaks and weekly goals |
| Journal | Private entries, search, answered prayers |
| Prayer | Private requests, answered and archived. Group sharing waits for sync |
| Progress | Points, streaks and milestones with the website's rules (one award per rule per day, reversals) |
| Profile | Name, translation, optional PIN, backup and restore |
| Community | Placeholder page explaining that it arrives with sync |

## How it is built

`offline/` is a Vite app that reuses the website's components and `lib/` code. Path aliases in
`offline/vite.config.ts` swap the server-only parts for on-device ones:

| Import | In the offline app |
|---|---|
| `@/app/actions/*` (server actions) | `offline/src/actions/*`: the same function names and results, writing to IndexedDB |
| `next/link`, `next/navigation` | `offline/src/shims/`: a small History API router |
| `@/lib/env`, `@/lib/supabase/client`, `server-only` | Shims with no server access |

- **Data.** IndexedDB database `rooted` (`offline/src/db/idb.ts`): profile, habits and
  completions, journal, prayers, saved verses, study notes and completions, plan enrolments
  and progress, the points ledger and milestones. Pages read through `useLive`
  (`offline/src/data/live.ts`); every action calls `refreshAll()` before it returns.
- **Content.** `npm run offline:content` exports the public-domain Bible text (BSB, KJV),
  published studies, plans, the verse-of-the-day list and the point rules from Supabase into
  `offline/public/content/` (about 8.5 MB). Nothing is generated; a missing passage shows as
  missing. It signs in with a member account through the publishable key, under RLS.
- **Rules.** `offline/src/data/rules.ts` mirrors the database functions `award_points`,
  `participation_streak` and `check_achievements`.
- **Android.** `MainActivity.java` serves the built app from the APK's assets at
  `https://appassets.androidplatform.net` (a name reserved for app content) and answers every
  other request with an error. `npm run android:build` builds `offline/`, copies it into
  `android/app/src/main/assets/site/`, and builds the signed APK.
- **Web app.** `offline/public/manifest.webmanifest` and the icons make it installable. At
  build time `offline/sw-plugin.ts` writes `dist/sw.js` from `offline/service-worker.js`, with
  every built file and a hash of its content. The service worker downloads them all on first
  visit (about 10 MB) and answers from the device afterwards; every page address gets
  `index.html`. An update downloads only changed files, and the app offers an Update button.
  The Android app does not register the service worker (`offline/src/pwa.ts`).

## Privacy and security

- The APK asks for **no permissions**, not even internet access. Nothing leaves the phone
  unless the person saves a backup file and moves it themselves.
- Data lives in the app's private storage. Android's own backups exclude it
  (`allowBackup="false"`, `data_extraction_rules.xml`).
- **PIN.** Optional, 4 to 6 digits. Stored as a PBKDF2-SHA256 hash (210,000 iterations,
  16-byte random salt), compared in constant time. Five wrong tries start a 30-second wait.
  The app locks again after a minute in the background. A PIN keeps other people who use the
  phone out of the app; it does not encrypt the data. A forgotten PIN can only be cleared by
  erasing everything (type ERASE) and restoring a backup.
- **Backups.** A JSON file with every record. Restore checks the file (app name, version,
  known stores only, every record has an id, a profile exists, at most 50 MB) and then replaces
  everything in one transaction. Backups are not encrypted: they hold the journal in plain
  text, so keep them somewhere private.
- **JavaScript bridge.** The page has one addition beyond a normal web page:
  `window.RootedAndroid.saveFile(name, type, text)`. It opens Android's "save to" screen; the
  person picks the place. It only works while the app's own page is showing, cleans the file
  name, and refuses more than 50 MB. The web view loads nothing but the APK's own files, and
  links to other sites open in the phone's browser.
- The page's Content Security Policy (`offline/index.html`) allows only the app's own scripts,
  styles, fonts and images.

## Building and sharing

```bash
npm run offline:content    # only when studies, plans or the Bible text change
npm run android:build      # builds offline/ and the signed APK into dist/
```

The APK (about 3.7 MB) is `dist/rooted-<version>.apk`. Send it by any means (USB, Google Drive,
WhatsApp, email). The person opens it and allows "install unknown apps" once. Android 7.0 or
later is needed. Updates install over the old version and keep the data, as long as they are
signed with the same key in `android/keystore/`; **back that folder up**.

To try the app in a browser while working on it: `npm run offline:dev` (port 5173).

## iPhone and iPad

iPhones cannot install APKs, and an App Store app needs a Mac and a paid Apple developer
account. Instead, `offline/dist` is put on any static host over HTTPS (`_headers` and
`_redirects` are for Netlify). It is live at https://rooted-offline.netlify.app (Netlify site
`rooted-offline`). To update it, copy `offline/dist` to a folder outside the project, add a
`netlify.toml` with `publish = "."`, and deploy from there. The person then:

1. Opens the link in Safari.
2. Taps Share, then Add to Home Screen.
3. Opens Rooted from the Home Screen and sets it up there. From then on it works with no
   internet.

Things that differ from Android:

- iOS keeps a Home Screen app's data apart from Safari's. The welcome screen tells Safari users
  to add Rooted to the Home Screen before setting it up.
- Removing Rooted from the Home Screen deletes its data. The profile page says so on iPhone and
  iPad. Save a backup first.
- Save a backup opens the share sheet, which offers Save to Files. If sharing is not available
  it falls back to a download.
- Home Screen web apps are not subject to Safari's seven-day storage limit. iOS may still clear
  data when the phone runs very low on space, so backups matter.
- The host sees that the files were downloaded, as with any website. Nothing the person writes
  is sent anywhere.

## Testing

- Unit tests (`tests/offline/offline-logic.test.ts`): streaks, Bible search matching, backup
  validation, the PIN hash and check, verse quotation marks.
- Browser smoke test of the built app (Playwright, no network except the app's own origin):
  setup with a PIN, habits, Bible reader and search, studies, plans, journal, prayer, progress,
  profile, community, an unknown page, and locking on reload. Re-lock after more than 60 s in
  the background, and not after 30 s.
- On an Android emulator in airplane mode, with the release APK: first launch and setup,
  home, Bible, More, profile, saving a backup through Android's save screen, erasing the app
  data and restoring the backup, PIN lock and unlock, and re-lock after 66 s in the background.
- Web app (`tests/offline/pwa.test.ts`): iPhone and iPad detection, the install hint, and the
  service worker's file list. In Chromium with all outside requests blocked: the service worker
  caches all 167 files; reload, a deep link to a chapter and search work offline; a new build is
  offered and Update reloads with the data kept. With an emulated iPhone: the install hint shows
  in Safari and not from the Home Screen, and the backup warning shows. Not yet tried on a real
  iPhone.

## What comes with sync

Groups, shared prayer requests, encouragement, discussions, the leadership rotation, reminders
and moving data between the phone and an account. The server parts already exist in the
website. Sync needs a way to merge on-device records with the account, which is not built yet.
