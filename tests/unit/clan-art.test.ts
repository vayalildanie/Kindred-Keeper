import { describe, expect, it } from "vitest";
import { clanLogo, logoSize } from "@/lib/clan-art";
import metrics from "@/lib/clan-logo-metrics.json";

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
  it("gives the clan names 28px letters, the 1.09 size, at most 260px long (v1.11)", () => {
    expect(Object.keys(metrics)).toHaveLength(16);
    for (const [key, m] of Object.entries(metrics)) {
      const logo = clanLogo(key)!;
      if (["ministry", "thin_blood"].includes(key)) expect(logo.width, key).toBeCloseTo(260);
      else expect(logo.height * m.body, key).toBeCloseTo(28);
      expect(logo.width, key).toBeLessThanOrEqual(260);
      expect(logo.height, key).toBeLessThan(58); // fits the 64px folded column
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
