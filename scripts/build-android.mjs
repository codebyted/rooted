#!/usr/bin/env node
// Builds the offline Android app (android/):
//
//   npm run android:build [-- --package=app.rooted.android]
//
// 1. Builds the offline app (offline/) and copies it into the APK's assets. The APK carries
//    the whole app, the Bible text and the studies, so it needs no server and no internet.
// 2. Creates a signing key on the first run, in android/keystore/. Keep that folder
//    private and backed up: updates to an installed app must be signed with the same key.
// 3. Writes the app name and version into the Android project.
// 4. Runs Gradle and copies the signed APK to dist/.
//
// Needs a JDK (Android Studio's bundled one is found automatically) and the Android SDK.
// No secret is ever printed.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const isWindows = process.platform === "win32";
const ROOT = resolve(import.meta.dirname, "..");
const ANDROID = join(ROOT, "android");
const KEYSTORE_DIR = join(ANDROID, "keystore");
const KEYSTORE_PROPS = join(KEYSTORE_DIR, "keystore.properties");
const KEY_ALIAS = "rooted";

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

// ---------------------------------------------------------------- inputs
const packageId = arg("package") ?? process.env.ANDROID_PACKAGE_NAME ?? "app.rooted.android";
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageId)) fail(`"${packageId}" is not a valid Android package name (for example app.rooted.android).`);

const appName = (process.env.NEXT_PUBLIC_APP_NAME || "Rooted").trim();
const versionName = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
// Minutes since 2026: always increasing, as Android requires for updates.
const versionCode = Math.max(1, Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000));

// ---------------------------------------------------------------- tools
function findJavaHome() {
  const candidates = [
    process.env.JAVA_HOME,
    "C:/Program Files/Android/Android Studio/jbr",
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home",
    "/opt/android-studio/jbr",
    join(homedir(), "android-studio/jbr"),
  ].filter(Boolean);
  return candidates.find((dir) => existsSync(join(dir, "bin", isWindows ? "keytool.exe" : "keytool")));
}

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Android", "Sdk"),
    join(homedir(), "Library/Android/sdk"),
    join(homedir(), "Android/Sdk"),
  ].filter(Boolean);
  return candidates.find((dir) => existsSync(join(dir, "platforms")));
}

const javaHome = findJavaHome();
if (!javaHome) fail("No JDK found. Install Android Studio (it includes one) or set JAVA_HOME.");
const sdk = findSdk();
if (!sdk) fail("No Android SDK found. Install Android Studio or set ANDROID_HOME.");
const keytool = join(javaHome, "bin", isWindows ? "keytool.exe" : "keytool");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  if (result.error) throw result.error;
  return result;
}

// ---------------------------------------------------------------- signing key
function readProperties(file) {
  const out = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=\s]+)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

if (!existsSync(KEYSTORE_PROPS)) {
  mkdirSync(KEYSTORE_DIR, { recursive: true });
  const password = randomBytes(24).toString("base64url");
  const storeFile = "release.jks";
  // Passwords go through the environment, never the command line or the console.
  const made = run(
    keytool,
    [
      "-genkeypair", "-noprompt",
      "-keystore", join(KEYSTORE_DIR, storeFile),
      "-alias", KEY_ALIAS,
      "-keyalg", "RSA", "-keysize", "3072", "-validity", "10000",
      "-dname", `CN=${appName.replace(/[,=+<>#;"\\]/g, "")}`,
      "-storepass:env", "ROOTED_KEYSTORE_PASSWORD",
      "-keypass:env", "ROOTED_KEYSTORE_PASSWORD",
    ],
    { env: { ...process.env, ROOTED_KEYSTORE_PASSWORD: password } },
  );
  if (made.status !== 0) fail(`keytool could not create the signing key:\n${made.stderr}`);
  writeFileSync(
    KEYSTORE_PROPS,
    [
      "# Signing key for the Android app. Keep this folder private and backed up:",
      "# an installed app only accepts updates signed with the same key.",
      `storeFile=${storeFile}`,
      `storePassword=${password}`,
      `keyAlias=${KEY_ALIAS}`,
      `keyPassword=${password}`,
      "",
    ].join("\n"),
  );
  console.log("Created a signing key in android/keystore/. Back it up somewhere safe.");
}

const signing = readProperties(KEYSTORE_PROPS);
const listed = run(
  keytool,
  ["-list", "-v", "-keystore", join(KEYSTORE_DIR, signing.storeFile), "-alias", signing.keyAlias, "-storepass:env", "ROOTED_KEYSTORE_PASSWORD"],
  { env: { ...process.env, ROOTED_KEYSTORE_PASSWORD: signing.storePassword } },
);
const fingerprint = listed.stdout.match(/SHA256:\s*([0-9A-F:]{95})/)?.[1];
if (listed.status !== 0 || !fingerprint) fail(`Could not read the signing key's fingerprint:\n${listed.stderr}`);

// ---------------------------------------------------------------- project values
/** Escapes text for an Android string resource. */
function androidString(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/'/g, "\\'")
    .replace(/^([@?])/, "\\$1");
}

writeFileSync(join(ANDROID, "local.properties"), `sdk.dir=${sdk.replace(/\\/g, "/")}\n`);
writeFileSync(
  join(ANDROID, "app.properties"),
  [
    "# Written by scripts/build-android.mjs. Rebuild instead of editing.",
    `packageId=${packageId}`,
    `versionCode=${versionCode}`,
    `versionName=${versionName}`,
    "",
  ].join("\n"),
);
mkdirSync(join(ANDROID, "app/src/main/res/values"), { recursive: true });
writeFileSync(
  join(ANDROID, "app/src/main/res/values/app_generated.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<!-- Written by scripts/build-android.mjs. Rebuild instead of editing. -->
<resources>
    <string name="appName" translatable="false">${androidString(appName)}</string>
</resources>
`,
);

// ---------------------------------------------------------------- the offline app
const OFFLINE_DIST = join(ROOT, "offline", "dist");
const ASSETS = join(ANDROID, "app", "src", "main", "assets", "site");
if (!existsSync(join(ROOT, "offline", "public", "content", "manifest.json"))) {
  fail("The Bible text and studies are missing from offline/public/content. Run: npm run offline:content");
}
console.log("Building the offline app ...");
const vite = run(process.execPath, [join(ROOT, "node_modules", "vite", "bin", "vite.js"), "build", "--config", "offline/vite.config.ts"], {
  cwd: ROOT,
  stdio: "inherit",
});
if (vite.status !== 0 || !existsSync(join(OFFLINE_DIST, "index.html"))) fail("The offline app did not build. See the output above.");
rmSync(ASSETS, { recursive: true, force: true });
mkdirSync(ASSETS, { recursive: true });
cpSync(OFFLINE_DIST, ASSETS, { recursive: true });

// ---------------------------------------------------------------- build
console.log(`Building ${appName} ${versionName} (${versionCode}) ...`);
const gradleOptions = { cwd: ANDROID, stdio: "inherit", env: { ...process.env, JAVA_HOME: javaHome } };
// Windows: a full path, because cmd may be set not to look in the current folder
// (NoDefaultCurrentDirectoryInExePath), and verbatim quoting for paths with spaces.
const gradle = isWindows
  ? run("cmd.exe", ["/d", "/s", "/c", `""${join(ANDROID, "gradlew.bat")}" assembleRelease --console=plain"`], {
      ...gradleOptions,
      windowsVerbatimArguments: true,
    })
  : run(join(ANDROID, "gradlew"), ["assembleRelease", "--console=plain"], gradleOptions);
if (gradle.status !== 0) fail("The Gradle build failed. See the output above.");

const built = join(ANDROID, "app/build/outputs/apk/release/app-release.apk");
if (!existsSync(built)) fail(`Gradle finished but ${built} is missing.`);
mkdirSync(join(ROOT, "dist"), { recursive: true });
const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "app";
const apk = join(ROOT, "dist", `${slug}-${versionName}.apk`);
copyFileSync(built, apk);

console.log(`
APK: ${apk}
Package: ${packageId}
Signing key SHA-256: ${fingerprint}

The app works with no internet. Send the APK file to a phone and open it to install.`);
