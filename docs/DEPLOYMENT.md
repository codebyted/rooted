# Deployment

Rooted needs a Supabase project (Postgres, Auth, Storage, pg_cron) and a Node.js host for
Next.js, such as Vercel or any platform that runs `next start`.

## 1. Supabase project

1. Create a project and note its URL and **publishable** key (Settings → API). Rooted never needs the service-role key.
2. Apply the migrations in `supabase/migrations/` in filename order:
   - with the Supabase CLI: `supabase link --project-ref <ref>`, then `supabase db push`;
   - or paste each file into the SQL editor.

   Migration `0800` enables pg_cron and schedules the reminder and rotation jobs. Migration `1200` adds pg_net and the
   every-minute delivery job. Check them with `select jobname, schedule from cron.job;`.
3. Import Scripture text (see [BIBLE_CONTENT.md](BIBLE_CONTENT.md)). Importing needs an administrator account, so do step 7 first, then run:
   ```bash
   ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run bible:import -- BSB KJV
   ```

### Auth settings (Authentication → URL configuration and Settings)

| Setting | Value |
| --- | --- |
| Site URL | `https://your-domain` |
| Redirect URLs | `https://your-domain/auth/callback` (and preview domains if used) |
| Confirm email | On |
| Leaked password protection | On (may need a paid plan) |
| Minimum password length | 8 or more (the app requires 8 characters with a letter and a number) |
| SMTP | A custom SMTP provider. The built-in sender is rate-limited and meant for testing only |

Customise the confirmation and password-reset email templates so they carry your app's
name. The links must keep `{{ .ConfirmationURL }}`.

## 2. Environment variables

| Variable | Example | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://abc.supabase.co` | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | Public by design; RLS protects the data |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` | Used in auth email redirects |
| `NEXT_PUBLIC_APP_NAME` | `Rooted` | Optional rebrand |
| `TEST_USER_PASSWORD` | (leave unset) | Tests only. Never set it in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | `smtp.resend.com`, `587`, `false`, … | Email reminders. Server only |
| `EMAIL_FROM` | `Rooted <reminders@your-domain>` | Sender address on a domain your provider verified |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | (generated) | Push. Public by design: browsers need it to subscribe |
| `VAPID_PRIVATE_KEY` | (generated) | Push. Server only |
| `VAPID_SUBJECT` | `mailto:you@your-domain` | How push services can contact you. `mailto:` or `https:` |
| `NOTIFICATION_WORKER_SECRET` | (generated, 32+ characters) | Lets the server claim deliveries. Server only |

`NEXT_PUBLIC_*` values are built into the client bundle, so set them before building.
Each delivery channel is optional. Email turns on when `SMTP_HOST` and `EMAIL_FROM` are set,
push when the three VAPID values are set. A channel that is off is hidden from members.

## 3. Host the app

**Netlify (the live site, `https://rooted-bible-ijyz.netlify.app`):** `netlify.toml` sets
Node 22 and names Netlify's Next.js runtime (`@netlify/plugin-nextjs`). Uploaded builds
do not add the runtime on their own: without it the deploy has no functions and every
page is broken. Pages and route handlers run in one Netlify Function; `proxy.ts` runs as
an Edge Function.

The project is not a git repository, so it is deployed by uploading its source. Netlify's
upload command (the Netlify MCP `deploy-site` tool, or `npx @netlify/mcp`) zips every file
in the folder it runs in and ignores `.gitignore`. Running it in the project would upload
`.env.local` and `android/keystore/`. Always stage first and deploy from the staged folder:

```bash
node scripts/stage-deploy.mjs ../rooted-deploy   # copies only the build files, checks for secrets
cd ../rooted-deploy && npx -y @netlify/mcp@latest --site-id <site-id> --proxy-path "<from deploy-site>"
```

The staging script copies an allowlist (`app`, `components`, `lib`, `public`, configs) and
stops if any private value from `.env.local` appears in the copy. Changing an environment
variable on Netlify takes effect only after the next deploy.

New Netlify projects may start with **Visitor access → Team login protection** on. It
answers every request with 401 and a Netlify sign-in, which blocks members. Turn it off for
the production site. (The Android APK is offline and does not use the site.)

**Vercel:** import the repository, set the variables for Production (and Preview if you
use a separate Supabase project), and deploy. The framework preset handles the build.

**Any Node host:**
```bash
npm ci
npm run build
npm start          # listens on PORT, default 3000
```
Put the app behind HTTPS. Security headers are set by `next.config.ts`.

## 4. Email and push reminders

Every notification always appears in the app. Members can also have each kind sent by
email, by push, or both (Profile → Notifications). This is how it works:

1. When a notification is created, a database trigger queues an email and/or push delivery
   if the member chose that channel (and, for push, has at least one device).
2. The `rooted-deliver-notifications` cron job checks every minute. When something is due, it
   calls `POST https://your-domain/api/notifications/deliver` through pg_net.
3. That route claims the due deliveries from the database with the worker secret, sends them
   over SMTP and Web Push, and records the outcome. A failed send is tried up to three times in all,
   5 and then 10 minutes apart.

Set it up once per environment:

1. **Generate keys.** Run `npm run notifications:setup -- --env=.env.production.local` with
   `NEXT_PUBLIC_SITE_URL` set to your https address. It adds the VAPID keys, a
   `VAPID_SUBJECT` and `NOTIFICATION_WORKER_SECRET` to that file without printing them. Copy
   them to your host's environment variables. Keep one set of VAPID keys for good: devices
   subscribed with old keys stop receiving push if you change them.
2. **Connect the database.** The script prints one statement. Run it in the SQL editor:
   ```sql
   select private.configure_delivery('<sha256 of the worker secret>', 'https://your-domain/api/notifications/deliver');
   ```
   The database stores only the hash. Run it again if you rotate the secret or move domains.
3. **Email.** Set the `SMTP_*` variables and `EMAIL_FROM` for any provider. Verify the sending
   domain with the provider (SPF and DKIM) so reminders are not marked as spam. Each email
   has a one-click unsubscribe link for its category.
4. **Push.** Set `VAPID_SUBJECT` to a real `mailto:` address or your https site.
5. **Redeploy**, then check: Profile → Notifications → "Send a test email" and, on a phone,
   "Turn on notifications" then "Send a test".

**Phones.** Android (Chrome, Edge, Firefox, Samsung Internet) receives push in the browser,
or from the installed app. On iPhone and iPad (iOS 16.4 or later), Safari allows push only for
web apps added to the home screen. The app explains this and shows the Share → Add to Home
Screen steps.

**Without the cron job.** On a host where the database cannot reach the app (for example a
private network), call `POST /api/notifications/deliver` every minute from any scheduler.
The route needs no credentials. It sends only what the database says is due, each item once.

## 5. Android app (APK)

The APK is a complete offline Rooted (about 3.7 MB). It needs no hosting, no account and no
internet, so it can be sent to anyone. Each phone keeps its own data, with backup and restore
to a file. Group features wait for sync. Details: [OFFLINE_APP.md](OFFLINE_APP.md).

1. Install Android Studio once. It provides the JDK and the Android SDK.
2. If studies, plans or the Bible text changed, refresh the bundled content (signs in as a
   member through the publishable key; set `CONTENT_EMAIL` and `CONTENT_PASSWORD`, or it uses
   the test member from `.env.local`):
   ```bash
   npm run offline:content
   ```
3. Build:
   ```bash
   npm run android:build
   ```
   The signed APK is written to `dist/rooted-<version>.apk`.
4. The first build creates a signing key in `android/keystore/`. **Back that folder up and keep
   it private.** An installed app accepts updates only when they are signed with the same key.
   Never publish it or commit it.
5. Share the APK by USB, Google Drive, WhatsApp or email. The person opens it and allows
   "install unknown apps" once. For Google Play, upload an app bundle
   (`android/gradlew bundleRelease`) with Play App Signing.

A debug build (`cd android && ./gradlew assembleDebug`, `gradlew.bat` on Windows) installs
beside the release app as "Rooted (dev)" and allows inspecting its pages from Chrome's
`chrome://inspect`.

## 6. Before launch

- [ ] If `supabase/seed/dev_seed.sql` was ever run against this project, run `supabase/seed/dev_cleanup.sql`. It removes every `@rooted.test` account and the demo groups.
- [ ] Create the first administrator (step 7).
- [ ] Create at least one group (Admin → Groups), or let the first sign-ups wait in "unassigned" until you do.
- [ ] Review the starter content and point values (Admin → Content, Admin → Settings).
- [ ] Turn on leaked password protection and custom SMTP.
- [ ] Set up email and push reminders (step 4), or leave them off. The app works without them.
- [ ] Run the security advisor (Database → Advisors). The only expected warnings are listed in [SECURITY.md](SECURITY.md).
- [ ] UK audiences: decide about the KJV (see [BIBLE_CONTENT.md](BIBLE_CONTENT.md)).
- [ ] Enable database backups (point-in-time recovery on paid plans).

## 7. First administrator

Register through the app, verify the email, then in the SQL editor run:

```sql
select private.grant_admin_by_email('you@example.com');
```

From then on, administrators grant roles to others from Admin → Members.

## Operations

- **Leadership rotation** runs at minute 7 of every hour for the current and next week in each group's timezone. An administrator can also run it from Admin → Leadership.
- **Reminders** are created every 15 minutes at each member's local reminder time and de-duplicated per day.
- **Email and push** go out within about a minute of the notification. Deliveries older than 12 hours are skipped rather than sent late. To see the queue: `select channel, status, count(*) from private.notification_deliveries group by 1, 2;`. Rows with `status = 'failed'` have the reason in `last_error`.
- **Audit log** (Admin → Audit) records administrator actions, content and settings changes, group changes and account events.
- **Schema changes:** add a new migration file. Never edit applied migrations. After changing the schema, run `npm run db:types` with `SUPABASE_PROJECT_REF` set.

## Not included

- An iPhone App Store app. On iPhone and iPad, Rooted installs from Safari as a web app (see step 4).
- Error monitoring. Error boundaries show a digest reference that matches your host's server logs. Add a monitoring service if you need alerts.
