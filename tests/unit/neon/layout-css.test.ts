import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/neon.css"), "utf8");

describe("one page margin (v1.09)", () => {
  it("defines --gutter: 36px and --main-max: 718px (the 1280 look, v1.10) on .app", () => {
    expect(css).toMatch(/\.app\{[^}]*--gutter:36px/);
    expect(css).toMatch(/\.app\{[^}]*--main-max:718px/);
  });

  it("phones set --gutter: 20px inside @media (max-width:759px)", () => {
    const phone = css.match(/@media\s*\(max-width:759px\)\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(phone).toMatch(/\.app\{[^}]*--gutter:20px/);
  });

  it(".main pads with var(--gutter) and caps at --main-max", () => {
    const main = css.match(/^\.main\{([^}]+)\}/m)?.[1] ?? "";
    expect(main).toContain("padding:var(--gutter) var(--gutter) 60px");
    expect(main).toContain("max-width:calc(var(--main-max) + 2 * var(--gutter))");
    expect(main).toContain("margin-inline:auto");
  });

  it("no other .main rule sets a padding in px on the sides", () => {
    const rules = [...css.matchAll(/\.main\{([^}]+)\}/g)].map((m) => m[1]);
    expect(rules.length).toBeGreaterThan(0);
    for (const body of rules) {
      const pad = body.match(/padding:([^;]+)/)?.[1];
      if (!pad) continue;
      // padding shorthand: top right bottom [left]; the horizontal sides must use var(--gutter)
      const parts = pad.split(/\s+/);
      expect(parts[1]).toBe("var(--gutter)");
    }
    expect(css).not.toContain("20px 18px 50px");
  });
});

describe("trait columns are 3 or 1 (v1.09)", () => {
  it(".traits is a named inline-size container", () => {
    expect(css).toMatch(/\.traits\{[^}]*container:traits\s*\/\s*inline-size/);
  });

  it(".cols starts as one column and has no auto-fit", () => {
    const cols = css.match(/^\.cols\{([^}]+)\}/m)?.[1] ?? "";
    expect(cols).toContain("grid-template-columns:1fr");
    expect(cols).not.toContain("auto-fit");
  });

  it("one container query makes it three", () => {
    expect(css).toMatch(/@container traits \(min-width:40rem\)\{\.cols\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  });

  it("from 1025px three columns start a little earlier, so Core keeps its 1280 look (v1.10)", () => {
    expect(css).toMatch(/@media \(min-width:1025px\)\{@container traits \(min-width:36rem\)\{\.cols\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  });

  it("nothing gives .cols two columns", () => {
    expect(css).not.toContain("repeat(2");
  });
});

describe("font scale (v1.09: 25% smaller with 10.5px floor)", () => {
  it("scales body to 11.25px, page sign to 36px, and trait names to the 10.5px floor", () => {
    expect(css).toMatch(/^body\{[^}]*font:11\.25px\/1\.45/m);
    expect(css).toMatch(/^\.sign\{[^}]*font-size:36px/m);
    expect(css).toMatch(/^\.tn\{[^}]*font-size:10\.5px/m);
  });

  it("keeps Story's clan select at 16px so iOS does not auto-zoom", () => {
    expect(css).toMatch(/\.clan-pick select\{[^}]*font-size:16px/);
  });
});
