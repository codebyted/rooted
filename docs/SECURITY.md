# Security

## Principles

1. **The database enforces the rules.** Every table has Row Level Security. Anything privileged runs in a database function that checks who is calling. The Next.js server has no more rights than the signed-in user.
2. **No service-role key.** Rooted uses only the Supabase publishable key, in the browser and on the server, including the email and push sender. No code path needs the service-role key, and none reads it. Do not add it to the environment.
3. **Private means private.** Journal entries and private prayer requests are readable only by their author, administrators included. No administrator screen or API exposes them.
4. **The browser is untrusted.** Points, group placement, leadership rotation, attendance and every administrator action are decided by the database. The UI only displays the results.

## Access control

### Roles
`member` (everyone), `group_leader`, `admin`, stored in `user_roles`. Members cannot
write that table. Administrators change roles through `admin_set_user_role`, which
refuses to let an administrator remove their own administrator role. The first
administrator is created from the SQL editor with `private.grant_admin_by_email`.
Credentials are never hard-coded.

### Row Level Security (summary)

| Data | Who can read | Who can write |
| --- | --- | --- |
| Journal entries | Owner only | Owner only |
| Private prayer requests | Owner only | Owner only |
| Group prayer requests | Owner and the owner's group | Owner. Group mates may only add "praying" and encouragement |
| Notes, saved verses, habits, completions, reading-plan progress | Owner | Owner, or RPCs for anything that awards points |
| Points ledger, achievements | Owner (aggregates through RPCs) | Internal functions only |
| Profiles | Self, members of a shared group, administrators | Self: name, bio and avatar only (column grants) |
| Groups, memberships, posts, comments, announcements, sessions | Members of that group, administrators | Group-scoped: posts and comments by members, announcements and moderation by group leaders, sessions by the week's leader |
| Studies, plans, verses | Published content: everyone signed in. Drafts: administrators | Administrators |
| Settings, point rules | Signed-in users (read) | Administrators |
| Audit log | Administrators | Internal functions and triggers only, append-only |
| Push subscriptions (devices) | Owner only | Owner may delete. Adding goes through `register_push_subscription` |
| Email and push delivery queue | Nobody through the API (`private` schema) | Internal trigger, then the worker functions below |

Column-level grants limit what a member may change even in their own rows. For example, a
member cannot change their `status`, their `group_id` on a prayer request, or any
`is_hidden` flag.

### Database functions
All `public` functions are `SECURITY DEFINER` with `search_path = ''`. Each one starts by
checking `auth.uid()` and the relevant permission. Administrator functions call
`private.require_admin()`, which raises SQLSTATE 42501. The `private` schema is not
exposed through the API. Signed-in users may execute only the read-only permission
helpers that RLS policies need.

Three functions are callable by the anonymous role, and only by it:
`claim_notification_deliveries`, `complete_notification_deliveries` and
`unsubscribe_email_category`. Each first calls `private.require_worker`, which compares
the SHA-256 of the secret it is given with the one stored in `private.delivery_config`.
Anything else raises 42501. Signed-in members cannot execute them at all.

## Accounts

- Email verification is required (a Supabase Auth setting; see [DEPLOYMENT.md](DEPLOYMENT.md)).
- **Suspension** sets the profile to `suspended` and sets `banned_until` on the auth user. The member is signed out on their next request and cannot sign in or refresh a token. They stop being group leader (an administrator picks a new one), and their upcoming weekly leadership turns are handed to the next member in the rotation. Administrators cannot suspend themselves.
- **Account deletion** (`delete_my_account`):
  - It cancels upcoming leadership weeks, finds replacements, and deletes the auth user. All personal data, journals included, is removed by cascading foreign keys.
  - An audit entry records that an account was deleted, with no personal content.
  - The only remaining administrator cannot delete their account.
- **Sessions.** Supabase cookies are refreshed in `proxy.ts`. Server code reads identity from verified JWT claims (`getClaims`), never from unverified session data.
- **Sign-out** is a POST. A GET to `/auth/signout` is accepted only to finish the suspended and deleted redirects. The worst a forged link can do is sign someone out.
- **Redirects.** The `next` parameter after sign-in is checked by `safeNext`, so only same-site paths are accepted (no open redirects).

## Input handling

- Every Server Action validates input with Zod before touching the database. The database repeats the important checks: lengths, dates, Monday week starts, valid timezones, capacity, and enum values.
- Error messages: `friendlyError` passes through only the messages functions raise on purpose (SQLSTATE 22023, P0001, P0002, 42501). Duplicate-key errors become "That already exists." Everything else becomes a generic message, and error boundaries show only a reference digest.
- User text is rendered as text by React. No `dangerouslySetInnerHTML` is used for user content.

## Email and push delivery

- **Worker secret.** `NOTIFICATION_WORKER_SECRET` (32+ random characters) lives only in the
  server environment. The database stores its SHA-256, never the secret. Without it, the
  queue cannot be read and nothing can be marked as sent.
- **Unauthenticated trigger.** `POST /api/notifications/deliver` needs no credentials, so
  pg_cron can call it without storing a secret. It can only send what the database says
  is due, each item once (rows are claimed with `FOR UPDATE SKIP LOCKED`). Overlapping
  calls share one run, and the response holds counts only.
- **What leaves the server.** Emails go to the member's own verified address. Push
  payloads hold the title, a short body and a same-site path. Web Push encrypts them
  end to end for the device (RFC 8291, `aes128gcm`), so the push service cannot read them.
  Links in emails and pushes are rebuilt from same-site paths only, never from outside URLs.
- **No server-side request forgery.** A browser hands the server a push endpoint URL, and
  the server then sends requests to it. Endpoints must be `https` on a known push service
  (Google FCM, Mozilla, Apple, Microsoft WNS). A CHECK constraint enforces this,
  `register_push_subscription` enforces it again, and so does the sender before every request.
  The key formats are validated too. A member keeps at most ten devices. Endpoints that the
  push service reports gone (404 or 410) are deleted.
- **Unsubscribe links.** Each email has a link to `/unsubscribe` and an RFC 8058 one-click
  `List-Unsubscribe` header. The link carries an HMAC-SHA256 token over the member and
  category, keyed with the worker secret, and is compared in constant time. A token can
  only turn email off for one category of one member. The page asks for a click before
  acting, so link scanners in mail clients do not unsubscribe people.
- **Opt-in.** Email is off for every category until the member turns it on. Push needs
  the browser's own permission prompt on each device.
- **Queue limits.** Deliveries older than 12 hours are skipped. Suspended members,
  categories switched off, and members with no device are skipped when the queue is claimed.
  Deleting an account deletes its devices and pending deliveries.

## Android app

The APK is the offline app; see [OFFLINE_APP.md](OFFLINE_APP.md#privacy-and-security) for the
PIN, backups and on-device storage.

- The APK holds no secrets: only the app's code, public-domain Bible text, published studies
  and plans, and the icons.
- It asks for no permissions, not even internet access. Every request the page makes is
  answered from the APK's files or refused; links to other sites go to the phone's browser, and
  only `http`, `https`, `mailto` and `tel` links are handed on.
- One JavaScript bridge, `RootedAndroid.saveFile`, opens Android's "save to" screen for a
  backup. It works only while the app's own page is showing, cleans the file name, and refuses
  more than 50 MB. The person chooses where the file goes.
- The web view cannot read files or content providers and blocks mixed content. Page
  inspection from a computer is on in debug builds only.
- Android backups and phone-to-phone transfers exclude all app data (`allowBackup="false"` and
  `res/xml/data_extraction_rules.xml`).
- Personal data (journal, prayers, notes) stays on the phone, in the app's private storage. A
  PIN locks the app but does not encrypt the data. Backup files are plain JSON and hold the
  journal, so the app tells people to keep them somewhere private.
- The signing key and its password live in `android/keystore/`, which is ignored by git and
  must never be published. Someone holding it could publish an update that replaces the app.
  `npm run android:build` passes the password to `keytool` through the environment, never on
  the command line, and never prints it.
- `/.well-known/assetlinks.json` on the website remains for a future online app. It lists only
  the package name and public fingerprints.

## Browser hardening

`next.config.ts` sends these headers on every response:
- `Content-Security-Policy` with the following directives (`script-src` is left to Next.js defaults, because its bootstrap scripts are inline):
  - `img-src 'self' data: blob: <supabase origin>`
  - `object-src 'none'`
  - `base-uri 'self'`
  - `form-action 'self'`
  - `frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a restrictive `Permissions-Policy`.
- The `X-Powered-By` header is turned off.
- The service worker (`/sw.js`) is served with `Cache-Control: no-cache` and its own CSP,
  `default-src 'self'; script-src 'self'`. It opens only same-site paths when a
  notification is tapped.

### Profile photos
Avatars are uploaded straight to the `avatars` bucket. Storage policies allow writes only
inside the member's own folder, at most 2 MB, JPEG, PNG or WebP. A member could try to
point `profiles.avatar_url` at an outside server, to learn the IP addresses of group mates
who view the photo. Three layers block that:
1. A CHECK constraint requires the URL to end in `/storage/v1/object/public/avatars/<own user id>/<file>`.
2. `UserAvatar` renders only URLs that begin with this project's Supabase storage URL.
3. The CSP `img-src` directive blocks images from any other origin.

## Scripture integrity

Scripture text comes only from public-domain translations imported into the database,
with attribution. No text is generated or invented. If a passage is missing, the UI says
so. See [BIBLE_CONTENT.md](BIBLE_CONTENT.md).

## Supabase security advisor: accepted findings

| Finding | Status |
| --- | --- |
| *Signed-in users can execute SECURITY DEFINER function* (37 `public` functions) | **Accepted by design.** These functions are Rooted's API. Each checks the caller's identity and permission before doing anything. Integration tests confirm members are refused administrator functions. |
| *Public can execute SECURITY DEFINER function* (`claim_notification_deliveries`, `complete_notification_deliveries`, `unsubscribe_email_category`) | **Accepted by design.** These are the delivery worker's functions. The server calls them with the publishable key, so they must be open to the anonymous role. Each refuses any caller without the worker secret (see Database functions). Integration tests confirm a wrong secret and a signed-in member are both refused. |
| *Leaked password protection disabled* | **Turn it on before launch** (Auth → Settings). It is a dashboard setting and may require a paid plan. |

No RLS-disabled tables or exposed `private` functions are reported.

## Lessons recorded

Triggers that run as the invoking user, such as timezone validation, may call only
functions the `authenticated` role can execute. Missing this once made group creation
fail. It was fixed in migration `1000`, and `tests/integration/write-paths.test.ts` now
exercises every write the app performs, as each role, to catch the whole class of problem.

## Reporting a vulnerability

Please report security issues privately to the project maintainers rather than in a
public issue. Include steps to reproduce. We aim to acknowledge reports within a few days.
