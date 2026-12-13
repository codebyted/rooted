#!/usr/bin/env node
// Copies only the files Netlify needs to build Rooted into a separate folder:
//
//   node scripts/stage-deploy.mjs <output-folder>
//
// Netlify's upload command zips every file in the folder it runs in and does not read
// .gitignore, so running it in the project itself would upload .env.local, the Android
// signing key and other private files. Run it in the staged folder instead.
//
// After copying, every staged file is checked for the private values in .env.local
// (the test password, the push and worker secrets, SMTP password). If any is found the
// script stops with an error. No value is ever printed.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, mkdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parse } from "dotenv";

const ROOT = resolve(import.meta.dirname, "..");
const out = process.argv[2] ? resolve(process.argv[2]) : null;
if (!out) {
  console.error("Pass the output folder: node scripts/stage-deploy.mjs <output-folder>");
  process.exit(1);
}
if (out === ROOT || out.startsWith(ROOT + "\\") || out.startsWith(ROOT + "/")) {
  console.error("Stage outside the project folder, so the copy is not uploaded with itself.");
  process.exit(1);
}

// Everything the build reads. Nothing else is copied.
const INCLUDE = [
  "app",
  "components",
  "lib",
  "public",
  "proxy.ts",
  "next.config.ts",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "components.json",
  "netlify.toml",
];

// Remove what the deploy tool leaves behind (its state in .netlify is kept: it links the site).
if (existsSync(out)) {
  for (const entry of readdirSync(out)) {
    if (entry === ".netlify") continue;
    rmSync(join(out, entry), { recursive: true, force: true });
  }
} else {
  mkdirSync(out, { recursive: true });
}

for (const item of INCLUDE) {
  const from = join(ROOT, item);
  if (!existsSync(from)) {
    console.error(`Missing ${item}.`);
    process.exit(1);
  }
  cpSync(from, join(out, item), { recursive: true });
}

// ---------------------------------------------------------------- secret check
const PRIVATE_KEYS = ["TEST_USER_PASSWORD", "VAPID_PRIVATE_KEY", "NOTIFICATION_WORKER_SECRET", "SMTP_PASSWORD"];
const envPath = join(ROOT, ".env.local");
const env = existsSync(envPath) ? parse(readFileSync(envPath)) : {};
const secrets = PRIVATE_KEYS.map((key) => [key, env[key]]).filter(([, value]) => value && value.length >= 8);

function* files(dir) {
  for (const entry of readdirSync(dir)) {
    if (entry === ".netlify") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

let count = 0;
let leaks = 0;
for (const file of files(out)) {
  count++;
  const content = readFileSync(file).toString("latin1");
  for (const [key, value] of secrets) {
    if (content.includes(value)) {
      console.error(`The value of ${key} appears in ${relative(out, file)}.`);
      leaks++;
    }
  }
  if (/(^|[\\/])\.env(\.|$)/.test(file) || /keystore|\.jks$|\.keystore$/i.test(file)) {
    console.error(`Private file staged: ${relative(out, file)}.`);
    leaks++;
  }
}
if (leaks) {
  console.error("\nStopped: remove the private values above before deploying.");
  process.exit(1);
}
console.log(`Staged ${count} files in ${out}; no private values found.`);
