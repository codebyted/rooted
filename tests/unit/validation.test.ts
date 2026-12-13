import { describe, expect, it } from "vitest";
import {
  adminGroupSchema, adminPlanSchema, adminStudySchema, habitSchema, journalSchema, loginSchema, pointRuleSchema, prayerSchema,
  registerSchema, reasonSchema,
} from "@/lib/validation";

describe("auth schemas", () => {
  it("normalises email addresses", () => {
    const result = loginSchema.parse({ email: "  Grace@Example.COM ", password: "x" });
    expect(result.email).toBe("grace@example.com");
  });

  it("requires a reasonable password and a matching confirmation", () => {
    const base = { fullName: "Grace", email: "grace@example.com" };
    expect(registerSchema.safeParse({ ...base, password: "short1", confirmPassword: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "lettersonly", confirmPassword: "lettersonly" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "12345678", confirmPassword: "12345678" }).success).toBe(false);
    const mismatch = registerSchema.safeParse({ ...base, password: "walk2gether", confirmPassword: "walk2gethr" });
    expect(mismatch.success).toBe(false);
    expect(mismatch.error?.issues[0].path).toEqual(["confirmPassword"]);
    expect(registerSchema.safeParse({ ...base, password: "walk2gether", confirmPassword: "walk2gether" }).success).toBe(true);
  });

  it("rejects an empty name", () => {
    expect(registerSchema.safeParse({ fullName: "   ", email: "a@b.co", password: "walk2gether", confirmPassword: "walk2gether" }).success).toBe(false);
  });
});

describe("content schemas", () => {
  it("accepts journal categories and trims titles", () => {
    const entry = journalSchema.parse({ title: "  Morning  ", content: "", category: "gratitude", scriptureReference: "" });
    expect(entry.title).toBe("Morning");
    expect(journalSchema.safeParse({ title: "x", content: "", category: "diary", scriptureReference: "" }).success).toBe(false);
  });

  it("only allows private or group prayer visibility", () => {
    const base = { title: "Healing", details: "", category: "health", remind: false };
    expect(prayerSchema.safeParse({ ...base, visibility: "private" }).success).toBe(true);
    expect(prayerSchema.safeParse({ ...base, visibility: "public" }).success).toBe(false);
  });

  it("coerces habit numbers from form strings and keeps them in range", () => {
    const habit = habitSchema.parse({ name: "Fasting", description: "", icon: "leaf", dailyTarget: "1", weeklyGoal: "2", reminderTime: "" });
    expect(habit.dailyTarget).toBe(1);
    expect(habit.weeklyGoal).toBe(2);
    expect(habitSchema.safeParse({ ...habit, weeklyGoal: 8 }).success).toBe(false);
    expect(habitSchema.safeParse({ ...habit, dailyTarget: 0 }).success).toBe(false);
    expect(habitSchema.safeParse({ ...habit, reminderTime: "25:00" }).success).toBe(false);
  });
});

describe("admin schemas", () => {
  it("never allows negative participation points", () => {
    expect(pointRuleSchema.safeParse({ key: "prayer", points: -5, isActive: true }).success).toBe(false);
    expect(pointRuleSchema.safeParse({ key: "prayer", points: "15", isActive: true }).data?.points).toBe(15);
  });

  it("requires a real reason for overrides", () => {
    expect(reasonSchema.safeParse({ reason: "ok" }).success).toBe(false);
    expect(reasonSchema.safeParse({ reason: "Travelling this week" }).success).toBe(true);
  });

  it("validates plan slugs", () => {
    const base = { title: "Plan", summary: "", description: "", category: "", status: "draft" };
    expect(adminPlanSchema.safeParse({ ...base, slug: "gospel-of-john" }).success).toBe(true);
    expect(adminPlanSchema.safeParse({ ...base, slug: "Gospel of John" }).success).toBe(false);
    expect(adminPlanSchema.safeParse({ ...base, slug: "-bad-" }).success).toBe(false);
  });

  it("validates group capacity and meeting day", () => {
    const base = { name: "Living Water", description: "", meetingDay: 2, meetingTime: "19:00", timezone: "Africa/Nairobi", location: "", capacity: 12 };
    expect(adminGroupSchema.safeParse(base).success).toBe(true);
    expect(adminGroupSchema.safeParse({ ...base, meetingDay: null, capacity: null }).success).toBe(true);
    expect(adminGroupSchema.safeParse({ ...base, meetingDay: 8 }).success).toBe(false);
    expect(adminGroupSchema.safeParse({ ...base, capacity: 1 }).success).toBe(false);
  });

  it("limits a study to 20 questions", () => {
    const base = {
      title: "Study", theme: "", topic: "", bookId: 43, chapterStart: 15, verseStart: 1, chapterEnd: null, verseEnd: 11,
      introduction: "", keyVerse: "", studyDate: "", position: 0, status: "draft",
    };
    expect(adminStudySchema.safeParse({ ...base, questions: ["Why?"] }).success).toBe(true);
    expect(adminStudySchema.safeParse({ ...base, questions: Array(21).fill("Why?") }).success).toBe(false);
    expect(adminStudySchema.safeParse({ ...base, bookId: 67, questions: [] }).success).toBe(false);
  });
});
