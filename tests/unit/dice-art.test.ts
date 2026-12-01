import { afterEach, describe, expect, it, vi } from "vitest";
import { diceArtVars, dieFace, rouseFace } from "@/lib/dice-art";

afterEach(() => vi.unstubAllEnvs());

describe("dieFace", () => {
  it.each([
    [1, false, "blank"],
    [5, false, "blank"],
    [6, false, "success"],
    [9, false, "success"],
    [10, false, "crit"],
    [1, true, "bestial"],
    [2, true, "blank"],
    [5, true, "blank"],
    [6, true, "success"],
    [10, true, "messy"],
  ] as const)("a %i on a %s Hunger die shows %s", (value, hunger, face) => {
    expect(dieFace(value, hunger)).toBe(face);
  });
});

describe("rouseFace", () => {
  it("is an ankh for 6 or more, blank below", () => {
    expect(rouseFace(5)).toBe("blank");
    expect(rouseFace(6)).toBe("success");
    expect(rouseFace(10)).toBe("success");
  });
});

describe("diceArtVars", () => {
  it("points each face's CSS variable at its traced SVG", () => {
    expect(diceArtVars()["--die-crit"]).toBe('url("/dice-art/crit.svg")');
    expect(Object.keys(diceArtVars()).sort()).toEqual(["--die-bestial", "--die-crit", "--die-messy", "--die-success"]);
  });

  it("carries the GitHub Pages sub-path", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/Kindred-Keeper");
    expect(diceArtVars()["--die-crit"]).toBe('url("/Kindred-Keeper/dice-art/crit.svg")');
  });
});
