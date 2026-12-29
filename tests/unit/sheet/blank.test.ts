import { describe, expect, test } from "vitest";
import { blankSheetText, disciplinesSection } from "@/lib/sheet/blank";
import { DISCIPLINES } from "@/lib/sheet/names";
import { readSheet } from "@/lib/sheet/read";

describe("blank 1.14 text", () => {
  test("blank text starts with sheet: 1.14, opens with no warnings and all 12 at 0", () => {
    const text = blankSheetText();
    expect(text.startsWith("sheet: 1.14\n")).toBe(true);
    const r = readSheet(text);
    expect(r.ok && r.warnings).toEqual([]);
    expect(r.ok && r.sheet.disciplines.map((d) => [d.key, d.dots])).toEqual(DISCIPLINES.map((k) => [k, 0]));
  });

  test("a new character is a Thin-blood with Blood Potency 0 (2.0)", () => {
    const r = readSheet(blankSheetText());
    expect(r.ok && [r.sheet.clan.kind, r.sheet.bloodPotency]).toEqual(["thin-blood", 0]);
  });

  test("entries replace a body; extra keys go after the 12", () => {
    const t = disciplinesSection({ presence: "dots: 2\npowers: [Awe]", bloodlust: "dots: 1" });
    expect(t).toContain("  presence:\n    dots: 2\n    powers: [Awe]\n");
    expect(t.trimEnd().endsWith("  bloodlust:\n    dots: 1")).toBe(true);
    expect(t).toContain("  blood_sorcery:\n    dots: 0\n    rituals: []\n");
  });
});
