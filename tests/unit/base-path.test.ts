import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import manifest from "@/app/manifest";
import { withBase } from "@/lib/base-path";
import { clanLogo } from "@/lib/clan-art";

afterEach(() => vi.unstubAllEnvs());

describe("withBase", () => {
  it("leaves paths alone when the site is served from the root", () => {
    expect(withBase("/sw.js")).toBe("/sw.js");
    expect(withBase("/")).toBe("/");
  });

  it("prefixes the GitHub Pages sub-path", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper");
    expect(withBase("/sw.js")).toBe("/Kindred-Keeper/sw.js");
    expect(withBase("/")).toBe("/Kindred-Keeper/");
  });

  it("ignores a trailing slash on the base path", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper/");
    expect(withBase("/icons/icon-192.png")).toBe("/Kindred-Keeper/icons/icon-192.png");
  });
});

describe("app paths under the GitHub Pages sub-path", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper"));

  it("clan logos", () => {
    expect(clanLogo("toreador")?.url).toBe("/Kindred-Keeper/clan-art/toreador-logo.svg");
  });

  it("the web app manifest", () => {
    const m = manifest();
    expect(m.start_url).toBe("/Kindred-Keeper/");
    expect(m.scope).toBe("/Kindred-Keeper/");
    expect(m.icons?.map((i) => i.src)).toEqual([
      "/Kindred-Keeper/icons/icon-192.png",
      "/Kindred-Keeper/icons/icon-512.png",
      "/Kindred-Keeper/icons/icon-maskable-512.png",
    ]);
  });
});
