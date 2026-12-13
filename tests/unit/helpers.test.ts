import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { fail, friendlyError, fromZod, ok, runAction } from "@/lib/actions";
import { safeNext } from "@/lib/redirects";
import { firstName, initials, plural, truncate } from "@/lib/format";

describe("safeNext", () => {
  it("allows same-site paths", () => {
    expect(safeNext("/bible/plans?x=1")).toBe("/bible/plans?x=1");
  });

  it("blocks open redirects and header injection", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/home\r\nSet-Cookie: x", "", null, 42]) {
      expect(safeNext(bad)).toBe("/home");
    }
    expect(safeNext("/" + "a".repeat(600))).toBe("/home");
  });
});

describe("friendlyError", () => {
  it("shows Rooted's own database messages", () => {
    expect(friendlyError({ code: "22023", message: "Week start must be a Monday" })).toBe("Week start must be a Monday");
    expect(friendlyError({ code: "P0002", message: "Group not found" })).toBe("Group not found");
  });

  it("hides internal details", () => {
    expect(friendlyError({ code: "XX000", message: "relation public.secret does not exist" })).toBe("Something went wrong. Please try again.");
    expect(friendlyError({ code: "42501", message: "new row violates row-level security policy" })).toBe("You don't have permission to do that.");
    expect(friendlyError({ code: "23505", message: "duplicate key value violates unique constraint \"x\"" })).toBe("That already exists.");
    expect(friendlyError(null, "Fallback")).toBe("Fallback");
  });
});

describe("action results", () => {
  it("maps zod issues to field errors", () => {
    const parsed = z.object({ title: z.string().min(1, "Title is required") }).safeParse({ title: "" });
    const result = fromZod(parsed.error!);
    expect(result).toEqual({ ok: false, error: "Title is required", fieldErrors: { title: "Title is required" } });
  });

  it("wraps unexpected errors but lets Next.js redirects through", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(runAction(async () => { throw new Error("db down"); })).resolves.toEqual(fail("Something went wrong. Please try again."));
    const redirectError = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/login;307;" });
    await expect(runAction(async () => { throw redirectError; })).rejects.toBe(redirectError);
    await expect(runAction(async () => ok(1, "fine"))).resolves.toEqual({ ok: true, data: 1, message: "fine" });
  });
});

describe("format", () => {
  it("formats names and counts", () => {
    expect(firstName("  Grace Wanjiru ")).toBe("Grace");
    expect(initials("Grace Njeri Wanjiru")).toBe("GW");
    expect(initials("Esther")).toBe("ES");
    expect(initials("  ")).toBe("?");
    expect(plural(1, "member")).toBe("1 member");
    expect(plural(3, "member")).toBe("3 members");
    expect(truncate("Abiding in the vine", 10)).toBe("Abiding i…");
    expect(truncate("Abiding  in", 9)).toBe("Abiding…");
    expect(truncate("Short", 10)).toBe("Short");
  });
});
