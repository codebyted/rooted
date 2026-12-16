import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isAppleMobile, shouldInstallFirst, type DeviceInfo } from "@offline/platform";
import { precacheEntries, writeServiceWorker } from "../../offline/sw-plugin";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A736B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

const device = (userAgent: string, extra: Partial<DeviceInfo> = {}): DeviceInfo => ({ userAgent, maxTouchPoints: 0, displayStandalone: false, ...extra });

describe("platform detection", () => {
  it("recognises iPhones and iPads, but not Macs or Android", () => {
    expect(isAppleMobile(device(IPHONE, { maxTouchPoints: 5 }))).toBe(true);
    expect(isAppleMobile(device(IPAD, { maxTouchPoints: 5 }))).toBe(true);
    expect(isAppleMobile(device(IPAD, { maxTouchPoints: 0 }))).toBe(false);
    expect(isAppleMobile(device(ANDROID, { maxTouchPoints: 5 }))).toBe(false);
  });

  it("asks iPhone Safari users to add Rooted to the Home Screen, but not once it is there", () => {
    expect(shouldInstallFirst(device(IPHONE, { maxTouchPoints: 5 }))).toBe(true);
    expect(shouldInstallFirst(device(IPHONE, { maxTouchPoints: 5, standalone: true }))).toBe(false);
    expect(shouldInstallFirst(device(IPHONE, { maxTouchPoints: 5, displayStandalone: true }))).toBe(false);
    expect(shouldInstallFirst(device(ANDROID, { maxTouchPoints: 5 }))).toBe(false);
  });
});

describe("service worker build step", () => {
  let dir = "";
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  function fakeBuild(): string {
    dir = mkdtempSync(join(tmpdir(), "rooted-sw-"));
    mkdirSync(join(dir, "dist/assets"), { recursive: true });
    mkdirSync(join(dir, "dist/content/bible/BSB"), { recursive: true });
    writeFileSync(join(dir, "dist/index.html"), "<html></html>");
    writeFileSync(join(dir, "dist/assets/index-abc.js"), "console.log(1)");
    writeFileSync(join(dir, "dist/assets/index-abc.js.map"), "{}");
    writeFileSync(join(dir, "dist/content/bible/BSB/1.json"), "{}");
    writeFileSync(join(dir, "dist/_headers"), "");
    writeFileSync(join(dir, "dist/_redirects"), "");
    writeFileSync(join(dir, "template.js"), "const PRECACHE = __PRECACHE__;");
    return join(dir, "dist");
  }

  it("lists every app file once, caches the page as /, and leaves out host files and source maps", () => {
    const entries = precacheEntries(fakeBuild());
    expect(entries.map((e) => e.url).sort()).toEqual(["/", "/assets/index-abc.js", "/content/bible/BSB/1.json"]);
    for (const entry of entries) expect(entry.rev).toMatch(/^[0-9a-f]{12}$/);
  });

  it("changes a file's revision only when its content changes", () => {
    const out = fakeBuild();
    const revs = () => new Map(precacheEntries(out).map((e) => [e.url, e.rev]));
    const before = revs();
    writeFileSync(join(out, "content/bible/BSB/1.json"), '{"1":[]}');
    const after = revs();
    expect(after.get("/")).toBe(before.get("/"));
    expect(after.get("/content/bible/BSB/1.json")).not.toBe(before.get("/content/bible/BSB/1.json"));
  });

  it("writes sw.js with the list in place of the placeholder", () => {
    const out = fakeBuild();
    const entries = writeServiceWorker(out, join(dir, "template.js"));
    const source = readFileSync(join(out, "sw.js"), "utf8");
    expect(source).toBe(`const PRECACHE = ${JSON.stringify(entries)};`);
    expect(precacheEntries(out).some((e) => e.url === "/sw.js")).toBe(false);
  });

  it("refuses a template where the placeholder is missing or repeated", () => {
    const out = fakeBuild();
    writeFileSync(join(dir, "template.js"), "// fills in __PRECACHE__\nconst PRECACHE = __PRECACHE__;");
    expect(() => writeServiceWorker(out, join(dir, "template.js"))).toThrow(/exactly once/);
    writeFileSync(join(dir, "template.js"), "const PRECACHE = [];");
    expect(() => writeServiceWorker(out, join(dir, "template.js"))).toThrow(/exactly once/);
  });
});
