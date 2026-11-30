import { describe, expect, it } from "vitest";
import { clanLogo, logoSize } from "@/lib/clan-art";

describe("logoSize (equal letter height)", () => {
  it("scales so the letter body is the same height for every logo", () => {
    const a = logoSize({ aspect: 4, body: 0.5 });
    const b = logoSize({ aspect: 4, body: 0.8 });
    expect(a.height * 0.5).toBeCloseTo(b.height * 0.8);
    expect(a.height * 0.5).toBeCloseTo(28);
  });

  it("keeps the shape and caps the length", () => {
    const s = logoSize({ aspect: 10, body: 0.8 }, { letterHeight: 28, maxLength: 260 });
    expect(s.width).toBeCloseTo(260);
    expect(s.width / s.height).toBeCloseTo(10);
  });
});

describe("clanLogo", () => {
  it("gives the traced logo and its size for a known clan", () => {
    const logo = clanLogo("toreador");
    expect(logo?.url).toBe("/clan-art/toreador-logo.svg");
    expect(logo!.width).toBeGreaterThan(0);
  });

  it("is null for a clan the app doesn't know", () => {
    expect(clanLogo(null)).toBeNull();
    expect(clanLogo("salubri_antitribu")).toBeNull();
  });
});
