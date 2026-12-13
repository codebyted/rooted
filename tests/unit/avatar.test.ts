import { beforeAll, describe, expect, it, vi } from "vitest";

const BASE = "https://example-project.supabase.co";
let isTrustedAvatarUrl: (src: string | null | undefined) => boolean;

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  ({ isTrustedAvatarUrl } = await import("@/components/shared/user-avatar"));
});

describe("isTrustedAvatarUrl", () => {
  const uid = "6f1c2a0e-1b2c-4d5e-8f90-0123456789ab";

  it("accepts images from this project's avatar bucket", () => {
    expect(isTrustedAvatarUrl(`${BASE}/storage/v1/object/public/avatars/${uid}/photo-1.webp`)).toBe(true);
  });

  it("rejects other hosts, other buckets and path tricks", () => {
    expect(isTrustedAvatarUrl(`https://tracker.example/storage/v1/object/public/avatars/${uid}/a.png`)).toBe(false);
    expect(isTrustedAvatarUrl(`${BASE}/storage/v1/object/public/other/${uid}/a.png`)).toBe(false);
    expect(isTrustedAvatarUrl(`${BASE}/storage/v1/object/public/avatars/../other/a.png`)).toBe(false);
    expect(isTrustedAvatarUrl(`${BASE}.evil.example/storage/v1/object/public/avatars/${uid}/a.png`)).toBe(false);
  });

  it("treats a missing value as no image", () => {
    expect(isTrustedAvatarUrl(null)).toBe(false);
    expect(isTrustedAvatarUrl(undefined)).toBe(false);
    expect(isTrustedAvatarUrl("")).toBe(false);
  });
});
