import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { readSheet } from "@/lib/sheet/read";
import { open } from "./open";

describe("readSheet: advantages, convictions, extras", () => {
  test("short and long advantage forms", () => {
    const { sheet, warnings } = open("backgrounds:\n  Contacts (Criminal): 3\n  Herd:\n    dots: 2\n    from: predator\n    note: night shift\n");
    expect(sheet.backgrounds).toEqual([
      { name: "Contacts (Criminal)", dots: 3, from: null, note: null },
      { name: "Herd", dots: 2, from: "predator", note: "night shift" },
    ]);
    expect(warnings).toEqual([]);
  });
  test("merits, loresheets and flaws read the same way", () => {
    const { sheet } = open("merits:\n  Iron Gullet: 3\nloresheets:\n  Week of Nightmares: 1\nflaws:\n  Prey Exclusion (Mortals): { dots: 1, from: predator }\n");
    expect(sheet.merits).toEqual([{ name: "Iron Gullet", dots: 3, from: null, note: null }]);
    expect(sheet.loresheets[0].name).toBe("Week of Nightmares");
    expect(sheet.flaws[0]).toEqual({ name: "Prey Exclusion (Mortals)", dots: 1, from: "predator", note: null });
  });
  test("budgets skip from: items and warn when over", () => {
    const { sheet, warnings } = open(
      "merits:\n  Iron Gullet: 3\nbackgrounds:\n  Resources: 5\n  Herd: { dots: 2, from: predator }\nflaws:\n  Prey Exclusion: 3\n",
    );
    expect(sheet.budgets).toEqual({ advantages: { used: 8, limit: 7 }, flaws: { used: 3, limit: 2 } });
    expect(warnings.map((w) => w.code)).toEqual(["over-budget-advantages", "over-budget-flaws"]);
  });
  test("from: play is what was added while spending, outside the creation dots (1.13)", () => {
    const { sheet, warnings } = open("backgrounds:\n  Haven: 5\n  Herd: { dots: 4, from: play }\nflaws:\n  Enemy: { dots: 3, from: Play }\n");
    expect(sheet.backgrounds[1].from).toBe("play");
    expect(sheet.budgets).toEqual({ advantages: { used: 5, limit: 7 }, flaws: { used: 0, limit: 2 } });
    expect(warnings.map((w) => w.code)).not.toContain("over-budget-advantages");
  });

  test("an unknown from: counts as bought, silently", () => {
    const { sheet, warnings } = open("merits:\n  Bling: { dots: 2, from: shop }\n");
    expect(sheet.merits[0].from).toBeNull();
    expect(sheet.budgets.advantages.used).toBe(2);
    expect(warnings).toEqual([]);
  });
  test("thin-blood merit and flaw counts must match", () => {
    const r = open("merits:\n  Day Drinker: { dots: 1, from: thin_blood }\n", "Thin-blood");
    expect(r.warnings.map((w) => w.code)).toContain("thin-blood-mismatch");
    const ok = open("merits:\n  Day Drinker: { dots: 1, from: thin_blood }\nflaws:\n  Baby Teeth: { dots: 1, from: thin_blood }\n", "Thin-blood");
    expect(ok.warnings).toEqual([]);
  });
  test("convictions: both forms, warn above 3", () => {
    const { sheet, warnings } = open("convictions:\n  - conviction: Protect kids\n    touchstone: Ellie\n  - Repay debts\n  - A\n  - B\n");
    expect(sheet.convictions[0]).toEqual({ conviction: "Protect kids", touchstone: "Ellie" });
    expect(sheet.convictions[1]).toEqual({ conviction: "Repay debts", touchstone: null });
    expect(warnings.map((w) => w.code)).toEqual(["too-many-convictions"]);
  });
  test("notes is read as raw scalar text; other unknown sections stay in order", () => {
    const { sheet, warnings } = open("notes: hello\nstyle: noir\nhaven:\n  - Loft\n");
    expect(sheet.notes).toBe("hello");
    expect(sheet.extras).toEqual([
      { key: "style", value: "noir" },
      { key: "haven", value: ["Loft"] },
    ]);
    expect(warnings).toEqual([]);
  });

  test("extras fixture keeps exact multiline notes without trimming", () => {
    const r = readSheet(readFileSync(join(process.cwd(), "schema/sheet-fixtures/extras/input.yaml"), "utf8"));
    expect(r.ok && r.sheet.notes).toBe("Two lines\nof notes\n");
  });
});
