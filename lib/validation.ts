import { z } from "zod";
import { PRAYER_CATEGORY_VALUES } from "@/lib/constants";

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} can be up to ${max} characters`);

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} can be up to ${max} characters`);

const timeOfDay = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Use a time like 07:30")
  .or(z.literal(""));

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z
  .object({
    fullName: trimmed(1, 120, "Your name"),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match" });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match" });

export const onboardingSchema = z.object({
  fullName: trimmed(1, 120, "Your name"),
  bio: optionalText(500, "Your introduction"),
  interests: z.array(trimmed(1, 120, "Interest")).max(20),
  goals: z.array(trimmed(1, 120, "Goal")).max(12),
  readingTime: timeOfDay,
  prayerTime: timeOfDay,
  timezone: z.string().min(1).max(64),
  disabledCategories: z.array(z.string()).max(20),
});

export const profileSchema = z.object({
  fullName: trimmed(1, 120, "Your name"),
  bio: optionalText(500, "Your introduction"),
});

export const preferencesSchema = z.object({
  timezone: z.string().min(1).max(64),
  readingTime: timeOfDay,
  prayerTime: timeOfDay,
  preferredTranslation: z.string().min(1).max(16),
  leaderboardOptIn: z.boolean(),
  interests: z.array(trimmed(1, 120, "Interest")).max(20),
  goals: z.array(trimmed(1, 120, "Goal")).max(12),
});

export const journalSchema = z.object({
  title: trimmed(1, 200, "Title"),
  content: optionalText(50000, "Entry"),
  category: z.enum([
    "daily_reflection", "prayer", "bible_study_notes", "gratitude", "testimony", "lessons_learned", "personal",
  ]),
  scriptureReference: optionalText(120, "Scripture reference"),
});
export type JournalInput = z.infer<typeof journalSchema>;

export const prayerSchema = z.object({
  title: trimmed(1, 160, "Title"),
  details: optionalText(4000, "Details"),
  category: z.enum(PRAYER_CATEGORY_VALUES),
  visibility: z.enum(["private", "group"]),
  remind: z.boolean(),
});
export type PrayerInput = z.infer<typeof prayerSchema>;

export const answeredPrayerSchema = z.object({
  reflection: optionalText(4000, "Reflection"),
});

export const encouragementSchema = z.object({ message: trimmed(1, 1000, "Message") });

export const habitSchema = z.object({
  name: trimmed(1, 80, "Name"),
  description: optionalText(300, "Description"),
  icon: z.string().min(1).max(40),
  dailyTarget: z.coerce.number().int().min(1, "At least 1").max(20, "At most 20"),
  weeklyGoal: z.coerce.number().int().min(1, "At least 1 day").max(7, "At most 7 days"),
  reminderTime: timeOfDay,
});
export type HabitInput = z.infer<typeof habitSchema>;

export const studyNotesSchema = z.object({
  answers: z.record(z.string(), z.string().max(5000, "Answers can be up to 5000 characters")),
  reflection: optionalText(10000, "Reflection"),
  application: optionalText(5000, "Application"),
  keyVerse: optionalText(500, "Key verse"),
});

export const postSchema = z.object({ body: trimmed(1, 5000, "Post") });
export const commentSchema = z.object({ body: trimmed(1, 2000, "Comment") });

export const announcementSchema = z.object({
  title: trimmed(1, 160, "Title"),
  body: trimmed(1, 5000, "Message"),
  isPinned: z.boolean(),
});

export const reportSchema = z.object({ reason: trimmed(3, 1000, "Reason") });

export const sessionSchema = z.object({
  sessionType: z.enum(["bible_study", "prayer_meeting"]),
  topic: optionalText(160, "Topic"),
  scripture: optionalText(200, "Scripture"),
  studyId: z.string().uuid().or(z.literal("")),
  questions: z.array(z.string().trim().max(500, "Questions can be up to 500 characters")).max(20),
  notes: optionalText(10000, "Notes"),
  scheduledAt: z.string().max(40),
});

export const groupDetailsSchema = z.object({
  description: optionalText(1000, "Description"),
  meetingDay: z.coerce.number().int().min(1).max(7),
  meetingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 19:00"),
  location: optionalText(200, "Location"),
});

export const adminGroupSchema = z.object({
  name: trimmed(1, 80, "Name"),
  description: optionalText(1000, "Description"),
  meetingDay: z.coerce.number().int().min(1).max(7).nullable(),
  meetingTime: timeOfDay,
  timezone: z.string().min(1).max(64),
  location: optionalText(200, "Location"),
  capacity: z.coerce.number().int().min(2, "At least 2").max(500).nullable(),
});

const passageFields = {
  bookId: z.coerce.number().int().min(1).max(66),
  chapterStart: z.coerce.number().int().min(1),
  verseStart: z.coerce.number().int().min(1).nullable(),
  chapterEnd: z.coerce.number().int().min(1).nullable(),
  verseEnd: z.coerce.number().int().min(1).nullable(),
};

export const adminStudySchema = z.object({
  title: trimmed(1, 160, "Title"),
  theme: optionalText(120, "Theme"),
  topic: optionalText(120, "Topic"),
  ...passageFields,
  introduction: optionalText(6000, "Introduction"),
  keyVerse: optionalText(300, "Key verse"),
  studyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
  position: z.coerce.number().int().min(0).max(100000),
  status: z.enum(["draft", "published", "archived"]),
  questions: z.array(trimmed(1, 500, "Question")).max(20),
});

export const adminPlanSchema = z.object({
  title: trimmed(1, 120, "Title"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")
    .max(80),
  summary: optionalText(300, "Summary"),
  description: optionalText(4000, "Description"),
  category: optionalText(60, "Category"),
  status: z.enum(["draft", "published", "archived"]),
});

export const adminPlanDaySchema = z.object({
  title: trimmed(1, 160, "Title"),
  ...passageFields,
  reflectionPrompt: optionalText(1000, "Reflection prompt"),
});

export const pointRuleSchema = z.object({
  key: z.string().min(1).max(60),
  points: z.coerce.number().int().min(0, "Points can't be negative").max(1000),
  isActive: z.boolean(),
});

export const reasonSchema = z.object({ reason: trimmed(3, 500, "Reason") });
