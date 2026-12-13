# Product requirements

## Purpose

Rooted helps Christians grow in faith through daily Scripture, prayer and small-group
community. It should feel calm, warm and unhurried: a place to return to each day, not
a productivity tracker. Encouragement replaces pressure everywhere. A missed day is never
described as failure.

## Users and roles

| Role | Who | Can do |
| --- | --- | --- |
| Member | Everyone who registers | Personal study, habits, journal, prayer, their group's community |
| Weekly study leader | A member chosen by the rotation for one week | Prepare that week's session, take attendance, complete the session |
| Group leader | Assigned by an administrator | Lead tools at all times: sessions, announcements, moderation, group details |
| Administrator | Granted by another administrator | The admin area: members, groups, rotation, content, moderation, settings, audit |

A person can hold several roles. Administrators never see journal entries or private
prayer requests.

## Modules and requirements

### 1. Accounts
- Register with name, email and password. Verify the email. Sign in and out. Reset the password.
- Profile: name, short bio and photo (JPG, PNG or WebP, at most 2 MB).
- Preferences: timezone, reading and prayer reminder times, preferred translation, leaderboard opt-in.
- Notification preferences for each category.
- Change the password. Delete the account. The only remaining administrator cannot delete their account.
- Suspended accounts are signed out and cannot sign in.

### 2. Onboarding
Seven steps: welcome, profile, study interests, spiritual goals, daily rhythm (reading
time, prayer time, timezone), notifications, and group placement. Finishing places the
member in a group automatically, unless an administrator has turned automatic placement off.

### 3. Bible study
- Reader for every book and chapter, in each imported translation, with attribution.
- Search across the full text.
- Saved verses with personal notes.
- Studies: a dated or ordered study with a passage, introduction, key verse and reflection questions. A study counts as complete only when a written reflection exists.
- Reading plans: start, pause, resume, restart, leave. Mark days complete. Track progress.
- A verse of the day, rotated from a list that administrators curate.
- No Scripture text is invented. See [BIBLE_CONTENT.md](BIBLE_CONTENT.md).

### 4. Habits
- Seven built-in habits: Bible reading, prayer, Bible study, journaling, Scripture memorization, sermon or teaching, Bible study meeting.
- Custom habits (up to 30 in total), with a daily target, weekly goal, icon and optional reminder.
- Check in for today and the previous six days. Pause, reorder or delete habits. Built-in habits can be paused but not deleted.
- Streaks and weekly charts, each chart with a table view.

### 5. Journal
- Entries with title, content, category, optional Scripture reference and an "answered" date for prayer entries.
- Visible only to the author. No administrator interface exists for journals.

### 6. Points, achievements and leaderboards
- Points are awarded only by the server, from administrator-editable rules: Bible reading 10, prayer 10, journaling 10, memorization 15, study reflection 15, group study 15, prayer meeting 10.
- At most one award per rule per day for habits. Unchecking reverses the award. A full ledger is kept.
- Achievements such as a first study, seven days, thirty days, ten studies, and a month of journaling.
- The leaderboard covers the member's own group only and shows only members who opted in. Administrators can turn leaderboards off.

### 7. Groups
- Automatic balanced placement: a new member joins the smallest active group that has room. Ties go to the oldest group.
- Administrators can create, edit and archive groups, move or remove members, place unassigned members, and rebalance.
- Rebalancing moves the newest members first. It never moves group leaders or anyone with upcoming leadership duties.
- Every change is recorded in the audit log.

### 8. Weekly leadership rotation
- Weeks start on Monday, in each group's timezone.
- Each week the leader is chosen in this order:
  1. Not last week's leader.
  2. Whoever led least recently. Those who never led come first.
  3. Earliest to join the group.
  4. A stable tie-break.
- Skipped: members who opted out, are unavailable, were excluded by an administrator, or declined that week.
- A member may decline with a reason, and a replacement is chosen automatically.
- Administrators can override the leader with a written reason.
- The rotation runs hourly for this week and next, is idempotent, and keeps a full history.

### 9. Prayer
- Private requests (owner only) or group requests (shared with the member's group).
- Group members can tap "I'm praying" and send encouragement.
- Mark a request answered with an optional reflection. Archive or delete it.
- Optional reminders.

### 10. Community
- Group home: members, meeting details, announcements, discussion posts with comments and reactions.
- Sessions: the week's leader prepares a topic, passage and questions, records attendance and marks the session complete.
- Members can report posts, comments and group prayer requests. Group leaders and administrators can hide content and resolve reports.

### 11. Notifications
In-app notifications for daily reading, prayer and habit reminders (at local time),
new content, leadership duties, announcements, prayer updates, achievements and system
messages. Members can turn off each category.
- Each category can also go by email, by push, or both. Email is off until the member chooses it.
- Push is turned on per device, with the browser's permission. A member can send a test email and a test push.
- Every email has a one-click unsubscribe for its category.
- The community turns each channel on by configuring an SMTP provider or push keys. A channel that is not configured is hidden.

### 11a. Install on phones and computers
- Rooted installs from the browser as an app (Progressive Web App) on Android, iPhone, iPad and desktop: home screen icon, full screen, shortcuts, and an offline page.
- An "Install app" button where the browser supports it. On iPhone and iPad, Share → Add to Home Screen steps, which iOS needs before it allows push.
- A standalone Android app (APK) that opens Rooted in its own window, without needing Chrome. Links to the site open in it. It has no phone notifications (reminders appear in the app and by email).

### 12. Administration
- Overview analytics, member search and detail (participation, never journals), and group management.
- Leadership, content (studies, plans, verse of the day), moderation, settings (leaderboards, automatic placement, point values) and the audit log.

## Experience principles
- Mobile first. Bottom navigation with a "More" sheet on phones, and a sidebar on larger screens. Installable as an app.
- Accessible: semantic landmarks, labelled controls, keyboard support, visible focus, sufficient contrast, reduced-motion support, and table views for charts.
- Palette:

  | Name | Hex |
  | --- | --- |
  | Cream | `#F8F6F0` |
  | Ivory | `#FFFEFA` |
  | Sage | `#8A9B83` |
  | Forest | `#344C3D` |
  | Earth | `#8C715A` |
  | Taupe | `#D8CBB9` |
  | Charcoal | `#292D29` |
  | Muted | `#77796F` |
  | Border | `#E8E3D9` |

- Type: Lora for headings, Inter for body text.
- Icons from Lucide. No emoji used as icons.

## Out of scope for this release
- Licensed modern translations, which would need an API agreement.
- App Store and Google Play listings. The APK is shared directly; store publishing is on the roadmap.
- Multiple churches or organisations in one deployment.
