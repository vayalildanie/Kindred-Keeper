import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLAN_ACCENTS, CLAN_FG, CLAN_TEXT, contrastRatio, type ClanKey } from "@/lib/clans";

const BACKGROUND = "#0b0c10";
const SURFACE = "#121318";
const clans = Object.keys(CLAN_ACCENTS) as ClanKey[];

describe("CLAN_ACCENTS", () => {
  it("has 16 clans", () => {
    expect(clans).toHaveLength(16);
  });

  it.each(Object.entries(CLAN_ACCENTS))("%s accent meets 3:1 on the background", (_k, hex) => {
    expect(contrastRatio(hex, BACKGROUND)).toBeGreaterThanOrEqual(3);
  });

  it("computes known ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });
});

describe("CLAN_TEXT", () => {
  it.each(clans)("%s text tint meets 4.5:1 on the surface and raised/popover panels", (k) => {
    expect(contrastRatio(CLAN_TEXT[k], SURFACE)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(CLAN_TEXT[k], "#15161c")).toBeGreaterThanOrEqual(4.5);
  });
  it("keeps accents that already pass", () => {
    expect(CLAN_TEXT.gangrel).toBe(CLAN_ACCENTS.gangrel);
  });
});

describe("CLAN_FG", () => {
  it.each(clans)("%s label colour meets 4.5:1 on the clan fill", (k) => {
    expect(["#ffffff", BACKGROUND]).toContain(CLAN_FG[k]);
    expect(contrastRatio(CLAN_FG[k], CLAN_ACCENTS[k])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("globals.css clan tokens", () => {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

  it.each(clans)("%s rule matches clans.ts", (k) => {
    const rule = new RegExp(String.raw`\[data-clan="${k}"\]\s*\{([^}]*)\}`).exec(css);
    expect(rule, `no [data-clan="${k}"] rule`).not.toBeNull();
    const body = rule![1];
    const token = (name: string) => new RegExp(String.raw`--${name}:\s*(#[0-9a-f]{6})`, "i").exec(body)?.[1].toLowerCase();
    expect(token("clan")).toBe(CLAN_ACCENTS[k]);
    expect(token("clan-text")).toBe(CLAN_TEXT[k]);
    expect(token("clan-fg")).toBe(CLAN_FG[k]);
  });

  it("default tokens are Tremere's", () => {
    const root = /:root,\s*\.dark\s*\{([^}]*)\}/.exec(css)![1];
    expect(root).toContain(`--clan: ${CLAN_ACCENTS.tremere};`);
    expect(root).toContain(`--clan-text: ${CLAN_TEXT.tremere};`);
    expect(root).toContain(`--clan-fg: ${CLAN_FG.tremere};`);
  });

  it("exposes clan-text and clan-fg to Tailwind", () => {
    expect(css).toContain("--color-clan-text: var(--clan-text);");
    expect(css).toContain("--color-clan-fg: var(--clan-fg);");
  });
});
