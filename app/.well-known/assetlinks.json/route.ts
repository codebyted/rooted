/**
 * Digital Asset Links for the Android app (android/, built by `npm run android:build`).
 * Android reads this file to confirm that the app signed with these keys belongs to
 * this site. Only then do links to the site open straight in the app.
 *
 * Configured with ANDROID_PACKAGE_NAME and ANDROID_CERT_SHA256 (comma-separated, for
 * example your own key and Google Play's app signing key). With neither set it lists
 * nothing, which is valid and means "no app".
 */
const PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export const dynamic = "force-dynamic";

export function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME?.trim() ?? "";
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter((f) => FINGERPRINT.test(f));

  const statements =
    PACKAGE.test(packageName) && fingerprints.length > 0
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
          },
        ]
      : [];

  return Response.json(statements, { headers: { "Cache-Control": "public, max-age=300" } });
}
