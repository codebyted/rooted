import type { Database } from "@/lib/supabase/database.types";

type Enums = Database["public"]["Enums"];
export type JournalCategory = Enums["journal_category"];
export type NotificationCategory = Enums["notification_category"];
export type AppRole = Enums["app_role"];
export type LeadershipStatus = Enums["leadership_status"];
export type PrayerStatus = Enums["prayer_status"];
export type PrayerVisibility = Enums["prayer_visibility"];
export type SessionType = Enums["session_type"];
export type AttendanceStatus = Enums["attendance_status"];
export type ContentStatus = Enums["content_status"];
export type ReportTarget = Enums["report_target"];
export type ReportStatus = Enums["report_status"];

export const JOURNAL_CATEGORIES: { value: JournalCategory; label: string; prompt: string }[] = [
  { value: "daily_reflection", label: "Daily reflection", prompt: "What stood out to you today?" },
  { value: "prayer", label: "Prayer", prompt: "What would you like to bring before God?" },
  { value: "bible_study_notes", label: "Bible study notes", prompt: "What is this passage teaching you?" },
  { value: "gratitude", label: "Gratitude", prompt: "What are you thankful for right now?" },
  { value: "testimony", label: "Testimony", prompt: "How have you seen God at work?" },
  { value: "lessons_learned", label: "Lessons learned", prompt: "What has God been teaching you?" },
  { value: "personal", label: "Personal", prompt: "Write freely. This space is yours alone." },
];

export const journalCategoryLabel = (value: string) =>
  JOURNAL_CATEGORIES.find((c) => c.value === value)?.label ?? "Entry";

export const PRAYER_CATEGORIES = [
  { value: "general", label: "General" },
  { value: "health", label: "Health" },
  { value: "family", label: "Family" },
  { value: "work", label: "Work & studies" },
  { value: "spiritual_growth", label: "Spiritual growth" },
  { value: "guidance", label: "Guidance" },
  { value: "thanksgiving", label: "Thanksgiving" },
  { value: "other", label: "Other" },
] as const;

export type PrayerCategory = (typeof PRAYER_CATEGORIES)[number]["value"];
export const PRAYER_CATEGORY_VALUES = PRAYER_CATEGORIES.map((c) => c.value) as [PrayerCategory, ...PrayerCategory[]];
export const prayerCategoryLabel = (value: string) =>
  PRAYER_CATEGORIES.find((c) => c.value === value)?.label ?? "General";

export const NOTIFICATION_CATEGORIES: { value: NotificationCategory; label: string; description: string }[] = [
  { value: "daily_reading", label: "Daily reading", description: "A gentle nudge at your chosen reading time." },
  { value: "prayer_reminder", label: "Prayer reminders", description: "At your prayer time, for requests you asked to be reminded of." },
  { value: "habit_reminder", label: "Habit reminders", description: "At the reminder time you set on a habit." },
  { value: "new_content", label: "New studies", description: "When a new Bible study or reading plan is published." },
  { value: "group_meeting", label: "Group meetings", description: "A few hours before your group meets." },
  { value: "leadership", label: "Leadership", description: "When you are invited to lead your group for a week." },
  { value: "announcement", label: "Announcements", description: "News shared by your group leader." },
  { value: "prayer_update", label: "Prayer updates", description: "When someone prays for or encourages you." },
  { value: "achievement", label: "Milestones", description: "When you reach a new milestone." },
  { value: "system", label: "Account", description: "Important notices about your account." },
];

export const STUDY_INTERESTS = [
  "Gospels", "Psalms & wisdom", "Prayer", "Old Testament stories", "Letters of Paul", "Prophecy",
  "Discipleship", "Spiritual disciplines", "Relationships & family", "Faith at work", "Grief & hope", "Theology",
] as const;

export const SPIRITUAL_GOALS = [
  "Read the Bible daily", "Build a prayer habit", "Understand Scripture more deeply", "Memorise Scripture",
  "Grow in community", "Learn to lead others", "Find peace in anxious seasons", "Practise gratitude",
] as const;

export const LEADERSHIP_STATUS_LABEL: Record<LeadershipStatus, string> = {
  scheduled: "Invited",
  accepted: "Confirmed",
  declined: "Declined",
  replacement_requested: "Replacement requested",
  completed: "Completed",
  missed: "Not held",
  overridden: "Reassigned",
  cancelled: "Cancelled",
};

export const SESSION_TYPE_LABEL: Record<SessionType, string> = {
  bible_study: "Bible study",
  prayer_meeting: "Prayer meeting",
};

export const ROLE_LABEL: Record<AppRole, string> = {
  member: "Member",
  group_leader: "Group leader",
  admin: "Administrator",
};

export const REACTIONS = [
  { value: "amen", label: "Amen" },
  { value: "heart", label: "Love" },
  { value: "praying", label: "Praying" },
] as const;
export type Reaction = (typeof REACTIONS)[number]["value"];

/** Icons a member can choose for a custom habit (lucide names, see components/shared/icon.tsx). */
export const HABIT_ICON_CHOICES = [
  "sparkles", "book-open", "heart", "notebook-pen", "pen-line", "brain", "headphones", "users", "sun",
  "moon", "music", "hand-heart", "footprints", "leaf", "coffee", "church",
] as const;

export const POINT_RULE_LABELS: Record<string, string> = {
  bible_reading: "Bible reading",
  study_reflection: "Study reflection",
  prayer: "Prayer",
  journaling: "Journaling",
  memorization: "Memorisation",
  group_study: "Group Bible study",
  prayer_meeting: "Prayer meeting",
};
