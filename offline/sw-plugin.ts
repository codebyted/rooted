import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import type { Plugin } from "vite";

// Netlify reads these; the app never requests them.
const SKIP = new Set(["sw.js", "_headers", "_redirects"]);
const PLACEHOLDER = "__PRECACHE__";

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

export interface PrecacheEntry {
  url: string;
  rev: string;
}

/** Every file the built app needs, each with a hash of its content so unchanged files are not downloaded again. */
export function precacheEntries(outDir: string): PrecacheEntry[] {
  return listFiles(outDir)
    .map((path) => relative(outDir, path).split(sep).join("/"))
    .filter((file) => !SKIP.has(file) && !file.endsWith(".map"))
    .sort()
    .map((file) => ({
      // The page itself is cached as "/" because hosts may redirect /index.html to /.
      url: file === "index.html" ? "/" : `/${file}`,
      rev: createHash("sha256").update(readFileSync(join(outDir, file))).digest("hex").slice(0, 12),
    }));
}

/** Writes outDir/sw.js from the template, with the list of files to keep on the device. */
export function writeServiceWorker(outDir: string, templatePath: string): PrecacheEntry[] {
  const entries = precacheEntries(outDir);
  const template = readFileSync(templatePath, "utf8");
  const parts = template.split(PLACEHOLDER);
  if (parts.length !== 2) throw new Error(`${templatePath} must contain ${PLACEHOLDER} exactly once.`);
  writeFileSync(join(outDir, "sw.js"), parts.join(JSON.stringify(entries)));
  return entries;
}

export function serviceWorker(templatePath: string): Plugin {
  let outDir = "";
  return {
    name: "rooted-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      writeServiceWorker(outDir, templatePath);
    },
  };
}
