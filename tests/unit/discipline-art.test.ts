import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { disciplineArtUrl } from "@/lib/discipline-art";
import { DISCIPLINES } from "@/lib/sheet/names";

afterEach(() => vi.unstubAllEnvs());

describe("Discipline symbols", () => {
  it("each of the 12 has a scalable one-colour SVG", () => {
    for (const k of DISCIPLINES) {
      const svg = readFileSync(join(process.cwd(), `public/discipline-art/${k}.svg`), "utf8");
      expect(svg, k).toMatch(/<svg[^>]*viewBox=/);
      expect(svg, k).not.toMatch(/<svg[^>]*\swidth=/);
      expect(svg, k).toContain("<path");
    }
    expect(readFileSync(join(process.cwd(), "public/discipline-art/README.md"), "utf8")).toContain("Dark Pack Agreement");
  });

  it("URLs for the 12, null otherwise", () => {
    expect(disciplineArtUrl("presence")).toBe("/discipline-art/presence.svg");
    expect(disciplineArtUrl("bloodlust")).toBeNull();
  });

  it("carries the GitHub Pages sub-path", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper");
    expect(disciplineArtUrl("auspex")).toBe("/Kindred-Keeper/discipline-art/auspex.svg");
  });
});
