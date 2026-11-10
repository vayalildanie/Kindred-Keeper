import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/clans";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const root = /:root,\s*\.dark\s*\{([^}]*)\}/.exec(css)![1];
const token = (name: string) => new RegExp(String.raw`--${name}:\s*(#[0-9a-f]{6});`, "i").exec(root)?.[1];

describe("Nocturne tokens (R13)", () => {
  it("empty pip fill and empty box border reach 3:1 on the surface", () => {
    expect(contrastRatio(token("pip-empty")!, token("surface")!)).toBeGreaterThanOrEqual(3);
  });

  it("does not keep the unused --muted-text token", () => {
    expect(css).not.toContain("--muted-text");
  });
});
