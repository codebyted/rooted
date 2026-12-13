import { describe, expect, it } from "vitest";
import { completionRate, currentStreak, longestStreak, streakMessage, weekProgress } from "@/lib/streaks";

describe("currentStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(currentStreak(["2026-12-10", "2026-12-11", "2026-12-12"], "2026-12-12")).toBe(3);
  });

  it("keeps yesterday's streak alive until today is over", () => {
    expect(currentStreak(["2026-12-10", "2026-12-11"], "2026-12-12")).toBe(2);
  });

  it("is zero after a missed day", () => {
    expect(currentStreak(["2026-12-09", "2026-12-10"], "2026-12-12")).toBe(0);
  });

  it("ignores duplicates and works across month boundaries", () => {
    expect(currentStreak(["2026-11-30", "2026-12-01", "2026-12-01", "2026-12-02"], "2026-12-02")).toBe(3);
  });

  it("is zero with no activity", () => {
    expect(currentStreak([], "2026-12-12")).toBe(0);
  });
});

describe("longestStreak", () => {
  it("finds the longest run regardless of order", () => {
    expect(longestStreak(["2026-12-05", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-06"])).toBe(3);
  });

  it("handles leap days", () => {
    expect(longestStreak(["2028-02-28", "2028-02-29", "2028-03-01"])).toBe(3);
  });

  it("is zero for no dates", () => {
    expect(longestStreak([])).toBe(0);
  });
});

describe("completionRate", () => {
  it("rounds to a whole percentage", () => {
    expect(completionRate(2, 3)).toBe(67);
  });

  it("caps at 100 and guards against zero", () => {
    expect(completionRate(9, 7)).toBe(100);
    expect(completionRate(3, 0)).toBe(0);
  });
});

describe("weekProgress", () => {
  it("lists Monday to Sunday and checks the weekly goal", () => {
    const result = weekProgress(["2026-12-07", "2026-12-09", "2026-12-13", "2026-12-14"], "2026-12-07", 3);
    expect(result.days.map((d) => d.date)).toEqual([
      "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13",
    ]);
    expect(result.done).toBe(3);
    expect(result.goalMet).toBe(true);
  });
});

describe("streakMessage", () => {
  it("never uses guilt language", () => {
    for (const n of [0, 1, 3, 10, 45]) {
      expect(streakMessage(n)).not.toMatch(/fail|lost|broke|miss|behind|should/i);
    }
  });
});
