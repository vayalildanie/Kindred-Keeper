import { describe, expect, it } from "vitest";
import { clanLogo, logoSize } from "@/lib/clan-art";
import metrics from "@/lib/clan-logo-metrics.json";

describe("logoSize (equal letter height)", () => {
  it("scales so the letter body is the same height for every logo", () => {
    const a = logoSize({ aspect: 4, body: 0.5 });
    const b = logoSize({ aspect: 4, body: 0.8 });
    expect(a.height * 0.5).toBeCloseTo(b.height * 0.8);
    expect(a.height * 0.5).toBeCloseTo(22);
  });

  it("keeps the shape and caps the length", () => {
    const s = logoSize({ aspect: 10, body: 0.8 }, { letterHeight: 28, maxLength: 260 });
    expect(s.width).toBeCloseTo(260);
    expect(s.width / s.height).toBeCloseTo(10);
  });
});

describe("clanLogo", () => {
  it("gives all 16 clan names the same 22px letters, none capped", () => {
    expect(Object.keys(metrics)).toHaveLength(16);
    for (const [key, m] of Object.entries(metrics)) {
      const logo = clanLogo(key)!;
      expect(logo.height * m.body, key).toBeCloseTo(22);
      expect(logo.width, key).toBeLessThan(260);
      expect(logo.height, key).toBeLessThan(48); // fits the 64px folded column
    }
  });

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
