// Unit tests for the offline app's on-device logic: streaks, Bible search matching,
// backup validation and the optional PIN.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@offline/db/types";
import { participationStreak } from "@offline/data/rules";
import { buildMatcher } from "@offline/data/content";
import { parseBackup } from "@offline/data/setup";
import { checkPin, isValidPin, pinFields } from "@offline/data/profile";
import { quoteVerse } from "@/lib/bible/quote";

// The PIN check reads the profile from IndexedDB; give it one held in memory instead.
const store = vi.hoisted(() => ({ profile: undefined as unknown }));
vi.mock("@offline/db/idb", () => ({
  STORES: ["meta", "habits", "habitCompletions", "journal", "prayers", "savedVerses", "studyNotes", "studyCompletions", "planEnrollments", "planProgress", "points", "achievements"],
  get: vi.fn(async (_store: string, id: string) => (id === "profile" ? store.profile : undefined)),
  getAll: vi.fn(async () => []),
  put: vi.fn(async () => undefined),
  remove: vi.fn(async () => undefined),
  dumpAll: vi.fn(async () => ({})),
  replaceAll: vi.fn(async () => undefined),
  newId: () => "id",
}));


describe("participationStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(participationStreak(["2026-12-11", "2026-12-12", "2026-12-13"], "2026-12-13")).toBe(3);
  });
  it("keeps a streak that ended yesterday", () => {
    expect(participationStreak(["2026-12-11", "2026-12-12"], "2026-12-13")).toBe(2);
  });
  it("is zero after a missed day", () => {
    expect(participationStreak(["2026-12-10", "2026-12-11"], "2026-12-13")).toBe(0);
  });
  it("counts each day once and crosses month ends", () => {
    expect(participationStreak(["2026-11-30", "2026-12-01", "2026-12-01"], "2026-12-01")).toBe(2);
  });
});

describe("buildMatcher", () => {
  it("matches words as word prefixes", () => {
    const match = buildMatcher("love")!;
    expect(match("For God so loved the world")).toBe(true);
    expect(match("Beloved, let us")).toBe(false);
  });
  it("requires quoted phrases in order", () => {
    const match = buildMatcher('"living water"')!;
    expect(match("he would have given you living water.")).toBe(true);
    expect(match("water that is living")).toBe(false);
  });
  it("needs every word", () => {
    const match = buildMatcher("faith hope")!;
    expect(match("faith, hope and love")).toBe(true);
    expect(match("faith alone")).toBe(false);
  });
  it("ignores stopwords and returns null for an empty query", () => {
    expect(buildMatcher("the and of")).toBeNull();
    expect(buildMatcher("   ")).toBeNull();
  });
  it("treats regex characters as plain text", () => {
    expect(() => buildMatcher('"a.b (c"')).not.toThrow();
  });
});

describe("parseBackup", () => {
  const valid = {
    app: "rooted-offline",
    version: 1,
    exportedAt: "2026-12-13T00:00:00Z",
    data: { meta: [{ id: "profile", fullName: "Ted" }], journal: [{ id: "j1" }], unknownStore: [{ id: "x" }] },
  };

  it("accepts a valid backup and drops unknown stores", () => {
    const result = parseBackup(JSON.stringify(valid));
    expect(result.journal).toEqual([{ id: "j1" }]);
    expect(Object.keys(result)).not.toContain("unknownStore");
  });
  it("rejects text that is not JSON", () => {
    expect(() => parseBackup("not json")).toThrow("isn't a Rooted backup");
  });
  it("rejects files from another app", () => {
    expect(() => parseBackup(JSON.stringify({ ...valid, app: "other" }))).toThrow("isn't a Rooted backup");
  });
  it("rejects a backup from a newer version", () => {
    expect(() => parseBackup(JSON.stringify({ ...valid, version: 99 }))).toThrow("newer version");
  });
  it("rejects records without ids", () => {
    expect(() => parseBackup(JSON.stringify({ ...valid, data: { ...valid.data, journal: [{ title: "x" }] } }))).toThrow("damaged");
  });
  it("rejects a backup without a profile", () => {
    expect(() => parseBackup(JSON.stringify({ ...valid, data: { journal: [] } }))).toThrow("no profile");
  });
});

describe("PIN", () => {
  beforeEach(() => {
    store.profile = undefined;
  });

  it("accepts 4 to 6 digits only", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("123456")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("1234567")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
  });

  it("stores a salted hash, never the PIN", async () => {
    const a = await pinFields("2468");
    const b = await pinFields("2468");
    expect(a.pinHash).not.toContain("2468");
    expect(a.pinSalt).not.toBe(b.pinSalt);
    expect(a.pinHash).not.toBe(b.pinHash);
  });

  it("checks the right PIN and refuses a wrong one", async () => {
    const fields = await pinFields("2468");
    store.profile = { id: "profile", fullName: "Ted", ...fields } as Partial<Profile>;
    expect(await checkPin("2468")).toBe(true);
    expect(await checkPin("2469")).toBe(false);
    expect(await checkPin("abcd")).toBe(false);
  });
});

describe("quoteVerse", () => {
  it("adds quotation marks to plain verse text", () => {
    expect(quoteVerse("Jesus wept.")).toBe("“Jesus wept.”");
  });
  it("does not double the marks of a verse inside a speech", () => {
    expect(quoteVerse("Do not be afraid or discouraged.”")).toBe("Do not be afraid or discouraged.”");
  });
});
