#!/usr/bin/env node
// Prepares email and push delivery for one environment.
//
//   npm run notifications:setup                 # uses .env.local
//   npm run notifications:setup -- --env=.env.production.local
//
// 1. Generates any missing secrets straight into the env file:
//      NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, NOTIFICATION_WORKER_SECRET
//    Existing values are never changed, and secrets are never printed.
// 2. Prints the SQL that tells the database the worker secret's SHA-256 (not the
//    secret itself) and where to reach the delivery route.
//
// SMTP settings (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM) come from
// your email provider; add them to the env file yourself. See docs/DEPLOYMENT.md.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { generateVAPIDKeys } from "web-push";

const envFile = process.argv.find((a) => a.startsWith("--env="))?.slice(6) ?? ".env.local";
if (!existsSync(envFile)) {
  console.error(`${envFile} not found. Copy .env.example to ${envFile} first.`);
  process.exit(1);
}

function parse(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) values[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return values;
}

const values = parse(readFileSync(envFile, "utf8"));
const added = [];
const lines = [];
function add(name, value) {
  lines.push(`${name}=${value}`);
  values[name] = value;
  added.push(name);
}

if (!values.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !values.VAPID_PRIVATE_KEY) {
  const keys = generateVAPIDKeys();
  add("NEXT_PUBLIC_VAPID_PUBLIC_KEY", keys.publicKey);
  add("VAPID_PRIVATE_KEY", keys.privateKey);
}
const site = values.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
if (!values.VAPID_SUBJECT) {
  // Push services use this to contact the sender about problems. It must be https: or mailto:.
  add("VAPID_SUBJECT", site.startsWith("https://") ? site : "mailto:push@example.com");
}
if (!values.NOTIFICATION_WORKER_SECRET) add("NOTIFICATION_WORKER_SECRET", randomBytes(32).toString("base64url"));

if (lines.length) {
  appendFileSync(envFile, `\n# Email and push delivery (added by scripts/setup-notifications.mjs)\n${lines.join("\n")}\n`);
  console.log(`Added to ${envFile}: ${added.join(", ")}`);
} else {
  console.log(`${envFile} already has the push keys and worker secret.`);
}
if (values.VAPID_SUBJECT === "mailto:push@example.com") {
  console.log("Set VAPID_SUBJECT to a real mailto: address or your https site before going live.");
}
if (!values.SMTP_HOST || !values.EMAIL_FROM) {
  console.log("Email stays off until SMTP_HOST and EMAIL_FROM (plus SMTP_USER/SMTP_PASSWORD) are set.");
}

const hash = createHash("sha256").update(values.NOTIFICATION_WORKER_SECRET).digest("hex");
const deliverUrl = site.startsWith("https://") ? `'${new URL("/api/notifications/deliver", site)}'` : "null";
console.log("\nRun this once in the Supabase SQL editor for this environment:\n");
console.log(`  select private.configure_delivery('${hash}', ${deliverUrl});\n`);
if (deliverUrl === "null") {
  console.log("The site URL is not public https, so the scheduler will not call it. In development, send due");
  console.log("notifications with: curl -X POST http://localhost:3000/api/notifications/deliver\n");
}
console.log("Restart the Next.js server so it picks up the new values.");
