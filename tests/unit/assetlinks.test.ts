import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/.well-known/assetlinks.json/route";

const FINGERPRINT = "60:40:B6:7B:69:01:21:F1:B6:6D:68:C4:26:31:53:28:AF:2D:21:2E:81:8D:86:CB:AC:71:DF:D5:55:B8:56:10";

async function statements() {
  return (await GET()).json();
}

describe("/.well-known/assetlinks.json", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("vouches for the Android app signed with the configured keys", async () => {
    vi.stubEnv("ANDROID_PACKAGE_NAME", "app.rooted.twa");
    vi.stubEnv("ANDROID_CERT_SHA256", `${FINGERPRINT.toLowerCase()}, ${FINGERPRINT.replace("60:40", "70:40")}`);
    expect(await statements()).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "app.rooted.twa",
          sha256_cert_fingerprints: [FINGERPRINT, FINGERPRINT.replace("60:40", "70:40")],
        },
      },
    ]);
  });

  it("lists nothing when the app is not configured or the values are malformed", async () => {
    expect(await statements()).toEqual([]);
    vi.stubEnv("ANDROID_PACKAGE_NAME", "app.rooted.twa");
    vi.stubEnv("ANDROID_CERT_SHA256", "not-a-fingerprint");
    expect(await statements()).toEqual([]);
    vi.stubEnv("ANDROID_PACKAGE_NAME", "Not A Package");
    vi.stubEnv("ANDROID_CERT_SHA256", FINGERPRINT);
    expect(await statements()).toEqual([]);
  });
});
