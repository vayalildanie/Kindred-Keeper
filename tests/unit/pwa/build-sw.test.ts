import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { linksFavicon, precacheList, renderWorker } from "../../../scripts/build-sw.mjs";

let out: string;

function file(rel: string) {
  const full = join(out, rel);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, "x");
}

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), "kk-out-"));
  for (const f of ["index.html", "manifest.webmanifest", "favicon.ico", "icons/icon-192.png",
    "clan-art/toreador-icon.svg", "clan-art/toreador-logo.svg", "clan-art/README.md",
    "dark-pack/dark-pack-logo.webp", "dark-pack/README.md",
    "dice-art/success.svg", "dice-art/README.md",
    "discipline-art/presence.svg", "discipline-art/README.md",
    "_next/static/chunks/app.js", "_next/static/chunks/app.js.map"]) file(f);
});
afterEach(() => rmSync(out, { recursive: true, force: true }));

describe("precacheList (static export)", () => {
  it("lists the shell, icons, badge symbols, dice symbols and built assets from the export folder", () => {
    expect(precacheList(out, "")).toEqual([
      "/",
      "/_next/static/chunks/app.js",
      "/clan-art/toreador-icon.svg",
      "/dark-pack/dark-pack-logo.webp",
      "/dice-art/success.svg",
      "/discipline-art/presence.svg",
      "/favicon.ico",
      "/icons/icon-192.png",
      "/manifest.webmanifest",
    ]);
  });

  it("prefixes every URL with the GitHub Pages sub-path", () => {
    const urls: string[] = precacheList(out, "/Kindred-Keeper");
    expect(urls[0]).toBe("/Kindred-Keeper/");
    expect(urls.every((u) => u.startsWith("/Kindred-Keeper/"))).toBe(true);
  });
});

describe("renderWorker", () => {
  it("fills in the cache name, base path and precache list", () => {
    const sw: string = renderWorker("abc", ["/Kindred-Keeper/"], "/Kindred-Keeper");
    expect(sw).toContain('const CACHE = "kk-abc";');
    expect(sw).toContain("discipline-art\\/"); // the Discipline symbols are served from the cache, so they work offline
    expect(sw).toContain('const BASE = "/Kindred-Keeper";');
    expect(sw).toContain('"/Kindred-Keeper/"');
    expect(sw).not.toMatch(/__[A-Z_]+__/);
  });
});

describe("linksFavicon", () => {
  it("needs an icon link at the site's own address", () => {
    const link = (href: string) => `<head><link rel="icon" href="${href}" type="image/x-icon"/></head>`;
    expect(linksFavicon(link("/Kindred-Keeper/favicon.ico"), "/Kindred-Keeper")).toBe(true);
    expect(linksFavicon(link("/favicon.ico?favicon.abc.ico"), "")).toBe(true);
    expect(linksFavicon(link("/favicon.ico"), "/Kindred-Keeper")).toBe(false);
    expect(linksFavicon('<link rel="apple-touch-icon" href="/favicon.ico"/>', "")).toBe(false);
  });
});
