import { TZDate } from "@date-fns/tz";
import { addDays, differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from "date-fns";

/** Dates in Rooted are ISO calendar days ("2026-12-12"); weeks start on Monday. */
export type ISODate = string;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value: unknown): value is ISODate {
  return typeof value === "string" && ISO_DATE.test(value) && !Number.isNaN(parseISO(value).getTime());
}

/** Today's calendar date in an IANA timezone. Falls back to UTC for unknown zones. */
export function todayIn(timezone: string, now: Date = new Date()): ISODate {
  try {
    return format(new TZDate(now.getTime(), timezone), "yyyy-MM-dd");
  } catch {
    return format(new TZDate(now.getTime(), "UTC"), "yyyy-MM-dd");
  }
}

/** Current hour (0–23) in a timezone, for greetings. */
export function hourIn(timezone: string, now: Date = new Date()): number {
  try {
    return new TZDate(now.getTime(), timezone).getHours();
  } catch {
    return now.getUTCHours();
  }
}

export function addDaysISO(date: ISODate, days: number): ISODate {
  return format(addDays(parseISO(date), days), "yyyy-MM-dd");
}

/** Monday of the ISO week containing `date`. */
export function weekStartOf(date: ISODate): ISODate {
  const d = parseISO(date);
  const isoDay = d.getDay() === 0 ? 7 : d.getDay();
  return addDaysISO(date, 1 - isoDay);
}

export function monthStartOf(date: ISODate): ISODate {
  return `${date.slice(0, 7)}-01`;
}

/** Days from `from` to `to` inclusive, ascending. */
export function dateRange(from: ISODate, to: ISODate): ISODate[] {
  const days = differenceInCalendarDays(parseISO(to), parseISO(from));
  return Array.from({ length: Math.max(days + 1, 0) }, (_, i) => addDaysISO(from, i));
}

export function lastNDays(today: ISODate, n: number): ISODate[] {
  return dateRange(addDaysISO(today, -(n - 1)), today);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}

export function formatDay(date: ISODate, pattern = "EEE d MMM"): string {
  return format(parseISO(date), pattern);
}

export function formatLongDate(date: ISODate): string {
  return format(parseISO(date), "EEEE, d MMMM yyyy");
}

export function formatDateTime(value: string | Date, timezone?: string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const zoned = timezone ? safeTZ(d, timezone) : d;
  return format(zoned, "d MMM yyyy, HH:mm");
}

export function formatShortDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return format(d, "d MMM yyyy");
}

export function timeAgo(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return `${formatDistanceToNowStrict(d)} ago`;
}

/** "07:30:00" -> "07:30". */
export function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : "";
}

function safeTZ(d: Date, timezone: string): Date {
  try {
    return new TZDate(d.getTime(), timezone);
  } catch {
    return d;
  }
}

export function greetingFor(hour: number): string {
  if (hour < 5) return "Peace be with you";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * Deterministic index for daily rotating content (verse of the day, daily study):
 * the same calendar day always maps to the same item.
 */
export function dailyIndex(date: ISODate, count: number): number {
  if (count <= 0) return 0;
  const days = differenceInCalendarDays(parseISO(date), parseISO("2024-01-01"));
  return ((days % count) + count) % count;
}

export const ISO_WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export function weekdayName(isoDay: number | null | undefined): string {
  return isoDay && isoDay >= 1 && isoDay <= 7 ? ISO_WEEKDAYS[isoDay - 1] : "";
}
