import type { z } from "zod";

/** Uniform result for Server Actions so forms can show friendly feedback. */
export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

export function fromZod(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fieldErrors[key] ??= issue.message;
  }
  return fail(Object.values(fieldErrors)[0] ?? "Please check the form and try again.", fieldErrors);
}

interface DbError {
  code?: string;
  message?: string;
}

/**
 * Turn a database or auth error into a message that is safe to show. Rooted's own
 * database functions raise readable messages with these SQLSTATEs; anything else is
 * replaced by a generic message so internal details never reach the browser.
 */
const SAFE_CODES = new Set(["22023", "P0002", "42501", "P0001"]);

export function friendlyError(error: DbError | null | undefined, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  const code = error.code ?? "";
  if (SAFE_CODES.has(code) && error.message) {
    if (code === "42501" && /permission denied|row-level security/i.test(error.message)) {
      return "You don't have permission to do that.";
    }
    return error.message;
  }
  if (code === "23505") return "That already exists.";
  if (code === "23514" || code === "22001") return "Some of the details are too long or not allowed.";
  if (code === "23503") return "That item is no longer available.";
  if (code === "PGRST116") return "We couldn't find that.";
  if (code === "42501") return "You don't have permission to do that.";
  return fallback;
}

export async function runAction<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (error) {
    // Let Next.js redirects and notFound() propagate.
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("[action]", error);
    return fail("Something went wrong. Please try again.");
  }
}
