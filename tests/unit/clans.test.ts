import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CLAN_ACCENTS,
  CLAN_FG,
  CLAN_PALETTE,
  CLAN_STYLES,
  CLAN_TEXT,
  LIGHTEST_PANEL,
  STYLE_BACKGROUND,
  colourDistance,
  contrastRatio,
  styleOf,
  type ClanKey,
} from "@/lib/clans";
import { CLAN_CSS_BEGIN, CLAN_CSS_END, clanCss } from "@/lib/clan-css";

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

describe("clan colours are individual", () => {
  const pairs = clans.flatMap((a, i) => clans.slice(i + 1).map((b) => [a, b] as const));
  const colourless = new Set(["caitiff", "thin-blood"]);

  it.each(pairs.filter(([a, b]) => !(colourless.has(a) && colourless.has(b))))(
    "%s and %s are at least 18 apart (CIE76)",
    (a, b) => {
      expect(colourDistance(CLAN_ACCENTS[a], CLAN_ACCENTS[b])).toBeGreaterThanOrEqual(18);
    },
  );

  it.each([...colourless])("%s is a colourless white", (k) => {
    const n = parseInt(CLAN_ACCENTS[k as ClanKey].slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    expect(Math.max(...ch) - Math.min(...ch)).toBeLessThanOrEqual(12);
    expect(Math.min(...ch)).toBeGreaterThanOrEqual(0xd0);
  });

  it("caitiff and thin-blood stay distinguishable from each other", () => {
    expect(colourDistance(CLAN_ACCENTS.caitiff, CLAN_ACCENTS["thin-blood"])).toBeGreaterThanOrEqual(5);
  });
});

describe("CLAN_PALETTE (gothic and noir)", () => {
  const cases = clans.flatMap((k) => CLAN_STYLES.map((style) => [k, style] as const));

  it.each(cases)("%s %s: text >= 4.5:1, icon and pip >= 3:1 on every surface it sits on", (k, style) => {
    const c = CLAN_PALETTE[k][style];
    for (const bg of [STYLE_BACKGROUND[style], SURFACE, LIGHTEST_PANEL]) {
      expect(contrastRatio(c.text, bg), `text on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.icon, bg), `icon on ${bg}`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c.pip, bg), `pip on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(clans)("%s keeps its accent as the base of both styles", (k) => {
    expect(CLAN_PALETTE[k].accent).toBe(CLAN_ACCENTS[k]);
  });

  it("gothic glows and noir does not", () => {
    expect(CLAN_PALETTE.tremere.gothic.glow).toMatch(/^0 0 4px #[0-9a-f]{6}99$/);
    expect(CLAN_PALETTE.tremere.noir.glow).toBe("none");
  });

  it("noir is calmer than gothic (lower saturation)", () => {
    const sat = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      return Math.max(...ch) - Math.min(...ch);
    };
    expect(sat(CLAN_PALETTE.brujah.noir.icon)).toBeLessThan(sat(CLAN_PALETTE.brujah.gothic.icon));
  });

  it("styleOf reads the document theme", () => {
    expect(styleOf("gothic")).toBe("gothic");
    expect(styleOf("noir")).toBe("noir");
    expect(styleOf("clan-tremere")).toBe("noir");
    expect(styleOf(null)).toBe("noir");
    expect(styleOf(undefined)).toBe("noir");
  });
});

describe("globals.css generated clan block", () => {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

  it("matches what scripts/gen-clan-css.ts would write (run `npm run gen:clans` if this fails)", () => {
    const begin = css.indexOf(CLAN_CSS_BEGIN);
    const end = css.indexOf(CLAN_CSS_END);
    expect(begin).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(begin);
    const block = css.slice(begin, end + CLAN_CSS_END.length).split(String.fromCharCode(13)).join("");
    expect(block).toBe(clanCss());
  });

  it.each(cases())("%s %s has a style rule", (k, style) => {
    expect(css).toContain(`[data-clan="${k}"][data-style="${style}"]`);
  });

  function cases() {
    return clans.flatMap((k) => CLAN_STYLES.map((style) => [k, style] as const));
  }
});
