// Records stored on the device. Field names follow the website's database where they can,
// so a later sync can map one to the other.
import type { JournalCategory, PrayerCategory } from "@/lib/constants";

export interface Profile {
  id: "profile";
  fullName: string;
  preferredTranslation: string;
  /** Empty means "follow the phone". */
  timezone: string;
  pinHash: string | null;
  pinSalt: string | null;
  createdAt: string;
}

export interface Habit {
  id: string;
  definitionKey: string | null;
  name: string;
  description: string;
  icon: string;
  dailyTarget: number;
  weeklyGoal: number;
  reminderTime: string | null;
  position: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitCompletion {
  /** `${habitId}:${date}` */
  id: string;
  habitId: string;
  date: string;
  count: number;
}

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  category: JournalCategory;
  scriptureReference: string | null;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PrayerStatus = "active" | "answered" | "archived";

export interface Prayer {
  id: string;
  title: string;
  details: string;
  category: PrayerCategory;
  status: PrayerStatus;
  remind: boolean;
  answeredAt: string | null;
  answerReflection: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedVerse {
  id: string;
  translationId: string;
  bookId: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  text: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/** Keyed by study id. */
export interface StudyNote {
  id: string;
  answers: Record<string, string>;
  reflection: string;
  application: string;
  keyVerse: string;
  createdAt: string;
  updatedAt: string;
}

/** Keyed by study id. */
export interface StudyCompletion {
  id: string;
  completedAt: string;
}

export type PlanStatus = "active" | "paused" | "completed";

/** Keyed by plan id. */
export interface PlanEnrollment {
  id: string;
  status: PlanStatus;
  startedAt: string;
  pausedAt: string | null;
  completedAt: string | null;
}

/** Keyed by plan day id. */
export interface PlanProgress {
  id: string;
  planId: string;
  completedAt: string;
}

export interface PointEntry {
  id: string;
  rule: string;
  points: number;
  date: string;
  sourceType: string;
  sourceId: string | null;
  createdAt: string;
  reversedAt: string | null;
}

/** Keyed by achievement key. */
export interface UserAchievement {
  id: string;
  awardedAt: string;
}
