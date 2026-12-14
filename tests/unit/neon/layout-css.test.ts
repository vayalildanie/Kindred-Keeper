import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/neon.css"), "utf8");

describe("one page margin (v1.09)", () => {
  it("defines --gutter: 24px and --main-max: 1100px on .app", () => {
    expect(css).toMatch(/\.app\{[^}]*--gutter:24px/);
    expect(css).toMatch(/\.app\{[^}]*--main-max:1100px/);
  });

  it("phones set --gutter: 16px inside @media (max-width:759px)", () => {
    const phone = css.match(/@media\s*\(max-width:759px\)\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(phone).toMatch(/\.app\{[^}]*--gutter:16px/);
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
