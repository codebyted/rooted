import { describe, expect, it } from "vitest";
import {
  addDaysISO, dailyIndex, dateRange, daysBetween, formatTime, greetingFor, isISODate, lastNDays, monthStartOf, todayIn,
  weekStartOf, weekdayName,
} from "@/lib/dates";

describe("todayIn", () => {
  const instant = new Date("2026-12-12T22:30:00Z");

  it("uses the member's timezone, not the server's", () => {
    expect(todayIn("Africa/Nairobi", instant)).toBe("2026-12-13");
    expect(todayIn("America/New_York", instant)).toBe("2026-12-12");
    expect(todayIn("UTC", instant)).toBe("2026-12-12");
  });

  it("falls back to UTC for an unknown zone", () => {
    expect(todayIn("Not/AZone", instant)).toBe("2026-12-12");
  });
});

describe("weekStartOf", () => {
  it("returns the Monday of the week", () => {
    expect(weekStartOf("2026-12-12")).toBe("2026-12-07"); // Saturday
    expect(weekStartOf("2026-12-13")).toBe("2026-12-07"); // Sunday belongs to the week before
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14"); // Monday
  });

  it("crosses year boundaries", () => {
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
  });
});

describe("date helpers", () => {
  it("adds days across months and leap years", () => {
    expect(addDaysISO("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysISO("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("builds inclusive ranges", () => {
    expect(dateRange("2026-12-10", "2026-12-12")).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(dateRange("2026-12-12", "2026-12-10")).toEqual([]);
    expect(lastNDays("2026-12-12", 3)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(daysBetween("2026-12-01", "2026-12-12")).toBe(11);
  });

  it("validates ISO dates", () => {
    expect(isISODate("2026-12-12")).toBe(true);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("12/12/2026")).toBe(false);
    expect(isISODate(20261212)).toBe(false);
  });

  it("formats small values", () => {
    expect(monthStartOf("2026-12-12")).toBe("2026-12-01");
    expect(formatTime("07:30:00")).toBe("07:30");
    expect(formatTime(null)).toBe("");
    expect(weekdayName(1)).toBe("Monday");
    expect(weekdayName(7)).toBe("Sunday");
    expect(weekdayName(0)).toBe("");
  });

  it("greets by time of day", () => {
    expect(greetingFor(3)).toBe("Peace be with you");
    expect(greetingFor(8)).toBe("Good morning");
    expect(greetingFor(13)).toBe("Good afternoon");
    expect(greetingFor(20)).toBe("Good evening");
  });
});

describe("dailyIndex", () => {
  it("is stable for a day and advances by one each day", () => {
    expect(dailyIndex("2026-12-12", 7)).toBe(dailyIndex("2026-12-12", 7));
    expect((dailyIndex("2026-12-12", 7) + 1) % 7).toBe(dailyIndex("2026-12-13", 7));
  });

  it("stays in range, including before the epoch", () => {
    for (const d of ["2023-06-01", "2024-01-01", "2026-12-12", "2031-02-28"]) {
      const i = dailyIndex(d, 5);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(5);
    }
    expect(dailyIndex("2026-12-12", 0)).toBe(0);
  });
});
