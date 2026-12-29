import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeChanges, diffLists, diffSheets, mergeChanges, redoReceipt, undoLast } from "@/lib/sheet/changes";
import { readLists, rebuildDisciplines } from "@/lib/sheet/disciplines-section";
import { editAdvantage, removeAdvantage } from "@/lib/sheet/advantage-edits";
import { setClan, setDisciplineDots, setNotes, setStoryText, setTrack, setTrackMax, setTracked, setTrait } from "@/lib/sheet/edit";
import { diffStory } from "@/lib/sheet/story-changes";
import { addConviction, addSpecialty, removeConviction, removeSpecialty } from "@/lib/sheet/list-edits";
import { disciplinesSection } from "@/lib/sheet/blank";
import { readSheet } from "@/lib/sheet/read";
import { writeReceipts, type SavedReceipt } from "@/lib/sheet/receipts";
import { small } from "../../support/samples";

const BASE = readFileSync(join(process.cwd(), "tests/e2e/fixtures/marguerite.yaml"), "utf8").replace(/\r\n/g, "\n");
const sheetOf = (t: string) => {
  const r = readSheet(t);
  if (!r.ok) throw new Error(r.error.message);
  return r.sheet;
};
const receipt = (no: number, kind: string, changes?: SavedReceipt["changes"]): SavedReceipt => ({
  no, time: "2026-12-07T21:00", kind, input: kind, result: kind, ...(changes ? { changes } : {}),
});

describe("diffSheets", () => {
  it("lists only what changed", () => {
    expect(diffSheets(sheetOf(BASE), sheetOf(setTrait(BASE, "skills", "stealth", 3)))).toEqual({ "skills.stealth": [2, 3] });
  });
  it("covers tracks, Disciplines and the clan", () => {
    let t = setTrack(BASE, "health", { superficial: 2, aggravated: 1 });
    t = setDisciplineDots(t, "dominate", 2);
    t = setClan(t, "Brujah");
    expect(diffSheets(sheetOf(BASE), sheetOf(t))).toEqual({
      "health.superficial": [1, 2],
      "health.aggravated": [0, 1],
      "disciplines.dominate.dots": [0, 2],
      clan: ["Toreador", "Brujah"],
    });
  });
});

describe("mergeChanges", () => {
  it("keeps the first before and the last after", () => expect(mergeChanges({ hunger: [2, 3] }, { hunger: [3, 4] })).toEqual({ hunger: [2, 4] }));
  it("drops a value back where it began", () => expect(mergeChanges({ hunger: [2, 3], clan: ["A", "B"] }, { hunger: [3, 2] })).toEqual({ clan: ["A", "B"] }));
});

describe("describeChanges", () => {
  it("names each change in words", () =>
    expect(describeChanges({ "skills.stealth": [1, 2], clan: ["Brujah", "Toreador"], "skills.animal_ken": [0, 1], "health.superficial": [0, 1] })).toBe(
      "Stealth 1 → 2, Clan Brujah → Toreador, Animal Ken 0 → 1, Health superficial 0 → 1",
    ));
});

describe("undoLast", () => {
  it("sets every change back and removes the receipt, in one text", () => {
    const t = writeReceipts(setTracked(BASE, "hunger", 3), [receipt(1, "rouse", { hunger: [2, 3] })]);
    const r = undoLast(t);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(sheetOf(r.text).tracking.hunger).toBe(2);
    expect(sheetOf(r.text).receipts).toEqual([]);
    expect(r.undone.no).toBe(1);
    expect(r.text).toBe(BASE);
  });

  it("refuses and names a value changed since", () => {
    const t = writeReceipts(setTrait(BASE, "skills", "stealth", 3), [receipt(1, "edit", { "skills.stealth": [1, 2] })]);
    expect(undoLast(t)).toEqual({ ok: false, message: "Stealth is 3 now, not 2, so `undo` stops here" });
  });

  it("undoes a clan change, a text value (Review Focus 5)", () => {
    const t = writeReceipts(setClan(BASE, "Brujah"), [receipt(1, "edit", { clan: ["Toreador", "Brujah"] })]);
    const r = undoLast(t);
    expect(r.ok && sheetOf(r.text).clan.label).toBe("Toreador");
  });

  it("undoes Health and a Discipline together", () => {
    const after = setDisciplineDots(setTrack(BASE, "health", { superficial: 3, aggravated: 0 }), "presence", 3);
    const t = writeReceipts(after, [receipt(1, "spend", { "health.superficial": [1, 3], "disciplines.presence.dots": [2, 3] })]);
    const r = undoLast(t);
    expect(r.ok && sheetOf(r.text).tracking.health.superficial).toBe(1);
    expect(r.ok && sheetOf(r.text).disciplines.find((d) => d.key === "presence")?.dots).toBe(2);
  });

  it("takes only the newest receipt", () => {
    const t = writeReceipts(BASE, [receipt(1, "roll"), receipt(2, "roll")]);
    const r = undoLast(t);
    expect(r.ok && sheetOf(r.text).receipts.map((x) => x.no)).toEqual([1]);
  });

  it("a receipt without changes is simply removed", () => {
    const r = undoLast(writeReceipts(BASE, [receipt(1, "roll")]));
    expect(r.ok && r.text).toBe(BASE);
  });

  it("nothing to undo", () => expect(undoLast(BASE)).toEqual({ ok: false, message: "Nothing to undo" }));
});

describe("power lists in receipts (1.05 part B)", () => {
  const withMesmerize = (t: string) =>
    rebuildDisciplines(t, { dominate: { dots: 2, lists: { powers: [{ name: "Mesmerize", level: 2 }] } } });

  it("diffLists finds an added power", () =>
    expect(diffLists(BASE, withMesmerize(BASE))).toEqual({ "disciplines.dominate.powers": [[], [{ name: "Mesmerize", level: 2 }]] }));

  it("mergeChanges keeps the first before and the last after for lists; back where it began drops out", () => {
    const a = { name: "Compel", level: 1 };
    const b = { name: "Mesmerize", level: 2 };
    expect(mergeChanges({ "disciplines.dominate.powers": [[], [a]] }, { "disciplines.dominate.powers": [[a], [a, b]] })).toEqual({
      "disciplines.dominate.powers": [[], [a, b]],
    });
    expect(mergeChanges({ "disciplines.dominate.powers": [[], [a]] }, { "disciplines.dominate.powers": [[a], []] })).toEqual({});
  });

  it("undoLast takes a picked power back and the receipt goes", () => {
    const after = withMesmerize(BASE);
    const changes = { ...diffSheets(sheetOf(BASE), sheetOf(after)), ...diffLists(BASE, after) };
    const u = undoLast(writeReceipts(after, [receipt(1, "spend", changes)]));
    expect(u.ok).toBe(true);
    if (!u.ok) return;
    expect(readLists(u.text)["dominate.powers"]).toEqual([]);
    expect(sheetOf(u.text).disciplines.find((d) => d.key === "dominate")?.dots).toBe(sheetOf(BASE).disciplines.find((d) => d.key === "dominate")?.dots);
    expect(sheetOf(u.text).receipts).toEqual([]);
  });

  it("undoLast stops, naming Dominate powers, when the list changed since", () => {
    const after = withMesmerize(BASE);
    const moved = rebuildDisciplines(after, { dominate: { lists: { powers: [{ name: "Mesmerize", level: 2 }, { name: "Compel", level: 1 }] } } });
    const u = undoLast(writeReceipts(moved, [receipt(1, "edit", diffLists(BASE, after))]));
    expect(u).toEqual({ ok: false, message: "Dominate powers changed since, so `undo` stops here" });
  });

  it("describeChanges names what was added and removed", () =>
    expect(
      describeChanges({
        "disciplines.dominate.dots": [2, 3],
        "disciplines.dominate.powers": [[{ name: "Compel", level: 1 }], [{ name: "Mesmerize", level: 2 }]],
      }),
    ).toBe("Dominate 2 → 3, Dominate powers: + Mesmerize − Compel"));
});

describe("a flow-style disciplines section (final review fix)", () => {
  const flow =
    "sheet: 1.05\nname: Ana\nclan: Caitiff\ndisciplines: {animalism: {dots: 0}, auspex: {dots: 0}, blood_sorcery: {dots: 0}, celerity: {dots: 0}, dominate: {dots: 0}, fortitude: {dots: 0}, obfuscate: {dots: 0}, oblivion: {dots: 0}, potence: {dots: 0}, presence: {dots: 0}, protean: {dots: 0}, thin_blood_alchemy: {dots: 0}}\ntracking:\n  hunger: 2\n";

  it("opens, and diffLists skips it instead of throwing", () => {
    expect(readSheet(flow).ok).toBe(true);
    expect(diffLists(flow, setTracked(flow, "hunger", 3))).toEqual({});
  });

  it("undo of a tap still works on it", () => {
    const tapped = setTracked(flow, "hunger", 3);
    const receipt: SavedReceipt = { no: 1, time: "2026-12-08T10:00", kind: "tap", input: "tap", result: "Hunger 2 → 3", changes: { hunger: [2, 3] } };
    const r = undoLast(writeReceipts(tapped, [receipt]));
    expect(r.ok).toBe(true);
  });
});

describe("redoReceipt", () => {
  const withMesmerize = (t: string) =>
    rebuildDisciplines(t, { dominate: { dots: 2, lists: { powers: [{ name: "Mesmerize", level: 2 }] } } });

  it("reapplies scalar changes and appends the exact original SavedReceipt verbatim", () => {
    const original: SavedReceipt = {
      no: 7,
      time: "2026-12-09T21:15",
      kind: "roll",
      input: "(dex, stealth) bs",
      result: "Blood Surge Rouse: rolled 2 (Hunger rises to 3). Critical: 4 successes",
      changes: {
        hunger: [2, 3],
        "health.superficial": [1, 3],
        clan: ["Toreador", "Brujah"],
        "disciplines.presence.dots": [2, 3],
      },
      roll: {
        difficulty: 2,
        rerolled: false,
        dice: [
          { value: 10, hunger: false },
          { value: 9, hunger: false, surge: true },
          { value: 10, hunger: true },
        ],
      },
      parts: ["Dexterity 3", "Stealth 2", "Blood Surge 2"],
      rouse: { dice: [2], hungerBefore: 2, hungerAfter: 3 },
    };

    const r = redoReceipt(BASE, original);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.redone).toEqual(original);
    const s = sheetOf(r.text);
    expect(s.tracking.hunger).toBe(3);
    expect(s.tracking.health.superficial).toBe(3);
    expect(s.clan.label).toBe("Brujah");
    expect(s.disciplines.find((d) => d.key === "presence")?.dots).toBe(3);
    expect(s.receipts).toEqual([original]);
  });

  it("reapplies Discipline power/rite list changes via rebuildDisciplines", () => {
    const after = withMesmerize(BASE);
    const changes = { ...diffSheets(sheetOf(BASE), sheetOf(after)), ...diffLists(BASE, after) };
    const saved = receipt(3, "spend", changes);

    const r = redoReceipt(BASE, saved);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(readLists(r.text)["dominate.powers"]).toEqual([{ name: "Mesmerize", level: 2 }]);
    expect(sheetOf(r.text).disciplines.find((d) => d.key === "dominate")?.dots).toBe(2);
    expect(sheetOf(r.text).receipts).toEqual([saved]);
  });

  it("refuses when a scalar value no longer matches before, naming the value", () => {
    const moved = setTracked(BASE, "hunger", 4);
    const saved = receipt(1, "rouse", { hunger: [2, 3] });
    expect(redoReceipt(moved, saved)).toEqual({
      ok: false,
      message: "Hunger is 4 now, not 2, so `redo` stops here",
    });
  });

  it("refuses when a Discipline list no longer matches before, naming the list", () => {
    const after = withMesmerize(BASE);
    const saved = receipt(1, "edit", diffLists(BASE, after));
    expect(redoReceipt(after, saved)).toEqual({
      ok: false,
      message: "Dominate powers changed since, so `redo` stops here",
    });
  });

  it("undoLast followed by redoReceipt is a byte-for-byte round-trip", () => {
    const r1 = receipt(1, "roll");
    const r2: SavedReceipt = {
      no: 2,
      time: "2026-12-09T22:00",
      kind: "rouse",
      input: "rouse",
      result: "Rouse check: rolled 2. Hunger rises to 3",
      changes: { hunger: [2, 3] },
      rouse: { dice: [2], hungerBefore: 2, hungerAfter: 3 },
    };
    const beforeUndo = writeReceipts(setTracked(BASE, "hunger", 3), [r1, r2]);
    const u = undoLast(beforeUndo);
    expect(u.ok).toBe(true);
    if (!u.ok) return;
    const redone = redoReceipt(u.text, u.undone);
    expect(redone.ok).toBe(true);
    if (!redone.ok) return;
    expect(redone.text).toBe(beforeUndo);

    // Also verify round-trip for Discipline power list changes
    const afterPowers = withMesmerize(BASE);
    const powerChanges = { ...diffSheets(sheetOf(BASE), sheetOf(afterPowers)), ...diffLists(BASE, afterPowers) };
    const beforePowerUndo = writeReceipts(afterPowers, [receipt(1, "spend", powerChanges)]);
    const uPower = undoLast(beforePowerUndo);
    expect(uPower.ok).toBe(true);
    if (!uPower.ok) return;
    const redonePower = redoReceipt(uPower.text, uPower.undone);
    expect(redonePower.ok && redonePower.text).toBe(beforePowerUndo);
  });

  it("refuses broken YAML cleanly without throwing", () => {
    const r = redoReceipt("sheet: 1.05\nname: [broken", receipt(1, "roll"));
    expect(r.ok).toBe(false);
  });

  it("undoes and redoes story identity fields and imported custom predator via low-level replay, never tracking notes", () => {
    const custom = BASE.replace("predator_type: Siren", "predator_type: Velvet Shadow");
    const afterEdit = setStoryText(setStoryText(custom, "sire", "Dr. Vale: #2"), "predator_type", "Sandman");
    const diff = diffStory(custom, afterEdit);
    expect(Object.keys(diff).sort()).toEqual(["story.predator_type", "story.sire"]);

    const withReceipt = writeReceipts(afterEdit, [receipt(1, "edit", diff)]);
    const u = undoLast(withReceipt);
    expect(u.ok).toBe(true);
    if (!u.ok) return;
    expect(sheetOf(u.text).sire).toBe("Celeste Duval");
    expect(sheetOf(u.text).predatorType).toBe("Velvet Shadow");

    const rd = redoReceipt(u.text, u.undone);
    expect(rd.ok).toBe(true);
    if (!rd.ok) return;
    expect(sheetOf(rd.text).sire).toBe("Dr. Vale: #2");
    expect(sheetOf(rd.text).predatorType).toBe("Sandman");

    // Clan change to Thin-blood does not create a phantom predator_type diff
    const thin = setClan(custom, "Thin-blood");
    expect(diffStory(custom, thin)).toEqual({});
  });

  it("undoes and redoes grouped advantage removals, allows unrelated notes edits, and refuses conflicting or cross-section replay", () => {
    const after1 = removeAdvantage(BASE, "backgrounds", "Contacts (Musicians)");
    const after2 = removeAdvantage(after1, "backgrounds", "Resources");
    const diff = diffStory(BASE, after2);
    expect(Object.keys(diff)).toEqual(["story.backgrounds"]);
    expect(describeChanges(diff)).toContain("Backgrounds");
    expect(describeChanges(diff)).toContain("Contacts (Musicians)");
    expect(describeChanges(diff)).toContain("Resources");

    // Unrelated notes edit afterward is not a conflict
    const withNotes = setNotes(after2, "Play journal");
    const withReceipt = writeReceipts(withNotes, [receipt(1, "edit", diff)]);
    const u = undoLast(withReceipt);
    expect(u.ok).toBe(true);
    if (!u.ok) return;
    expect(sheetOf(u.text).backgrounds.map((b) => b.name)).toEqual(["Contacts (Musicians)", "Resources", "Herd"]);
    expect(sheetOf(u.text).notes).toBe("Play journal");

    const rd = redoReceipt(u.text, u.undone);
    expect(rd.ok).toBe(true);
    if (!rd.ok) return;
    expect(sheetOf(rd.text).backgrounds.map((b) => b.name)).toEqual(["Herd"]);

    // Changed-since rejection in that section
    const conflicting = BASE.replace("Resources: 2", "Resources: 4");
    const badUndo = undoLast(writeReceipts(conflicting, [receipt(1, "edit", diff)]));
    expect(badUndo.ok).toBe(false);

    // Refuses receipt whose stored text would alter notes or another section
    const crossSection = undoLast(
      writeReceipts(after2, [receipt(1, "edit", { "story.backgrounds": ["=notes: hijacked\n", diff["story.backgrounds"][1]] })]),
    );
    expect(crossSection.ok).toBe(false);
  });
});

describe("specialties and convictions in receipts (1.13)", () => {
  const wrap = (section: string) => `sheet: 1.05\nname: Ana\nclan: Brujah\nskills:\n  craft: 2\n${section}\n${disciplinesSection()}\n# play\ntracking:\n  hunger: 2\n`;
  const craft = (name: string) => (t: string) => addSpecialty(t, "craft", name);
  const without = (name: string) => (t: string) => removeSpecialty(t, "craft", name);
  const add = (c: string, touch = "") => (t: string) => addConviction(t, c, touch);
  const drop = (i: number) => (t: string) => removeConviction(t, i);
  const three = "convictions:\n  - conviction: A\n    touchstone: T   # t\n  - B  # b\n  - C\n";

  it.each<[string, string, (t: string) => string]>([
    ["first specialty, no section", "", craft("Sewing")],
    ["first specialty, blank section", "specialties:  # c\n  # performance: [Singing]\n", craft("Sewing")],
    ["one more", "specialties:\n  craft: [Sewing]  # c\n", craft("Carving")],
    ["an empty list", "specialties:\n  craft: []\n", craft("Carving")],
    ["a blank skill", "specialties:\n  craft:\n", craft("Carving")],
    ["without brackets", "specialties:\n  craft: Sewing  # c\n", craft("Carving")],
    ["dashes", "specialties:\n  craft:\n    - Sewing # c\n", craft("Carving")],
    ["one-line section", "specialties: { brawl: [Boxing] }\n", craft("Carving")],
    ["remove one of three", "specialties:\n  craft: [Sewing, Carving, Design]  # c\n", without("Carving")],
    ["remove the last", "specialties:\n  craft: [Sewing]\n", without("Sewing")],
    ["first conviction, no section", "", add("A", "T")],
    ["first conviction, blank section", "convictions:\n  # - Always repay a debt\n", add("A")],
    ["dashes at the edge", "convictions:\n- A\n", add("B")],
    ["an empty conviction list", "convictions: []  # c\n", add("B")],
    ["a one-line conviction list", "convictions: [A]  # c\n", add("B")],
    ["a single conviction", "convictions: A  # c\n", add("B")],
    ["remove the first", three, drop(0)],
    ["remove the second", three, drop(1)],
    ["remove the third", three, drop(2)],
    ["two the same", "convictions:\n  - A  # 1\n  - A  # 2\n", drop(1)],
    ["remove the only one, under a comment", "convictions:\n  # my rules\n  - A\n", drop(0)],
    ["remove the last, under a comment", "convictions:\n  - A\n\n  # the hard one\n  - B\n\n  # after\n", drop(1)],
    ["remove one under an unindented comment", "convictions:\n- A\n# the hard one\n- B\n", drop(1)],
    ["remove the last skill, under a comment", "specialties:\n  craft: [Sewing]\n  # from my sire\n  brawl: [Boxing]\n", (t) => removeSpecialty(t, "brawl", "Boxing")],
    ["remove the last of a skill's list, under a comment", "specialties:\n  craft:\n    - Sewing\n    # new\n    - Carving\n", without("Carving")],
    ["remove the last background, under a comment", "backgrounds:\n  Herd: 1\n  # the loft\n  Haven: 2\n", (t) => removeAdvantage(t, "backgrounds", "Haven")],
    ["add under a trailing comment", "convictions:\n  - A\n  # after\n", add("B")],
    ["dots", "backgrounds:\n  Haven: 2  # c\n  Herd: 1\n", (t) => editAdvantage(t, "backgrounds", "Haven", { dots: 4 })],
    ["a name", "backgrounds:\n  # the loft\n  Haven: { dots: 2, note: x }  # c\n", (t) => editAdvantage(t, "backgrounds", "Haven", { name: "Safe: House" })],
  ])("undo gives back the text byte for byte, redo the change: %s", (_name, section, change) => {
    for (const before of [wrap(section), wrap(section).replace(/\n/g, "\r\n")]) {
      const after = change(before);
      const text = writeReceipts(after, [receipt(1, "edit", diffStory(before, after))]);
      const undone = undoLast(text);
      expect(undone).toMatchObject({ ok: true, text: before });
      if (undone.ok) expect(redoReceipt(undone.text, undone.undone)).toMatchObject({ ok: true, text });
    }
  });

  it.each<[string, string, ((t: string) => string)[]]>([
    ["remove, then add another", "convictions:\n  # my rules\n  - A\n", [drop(0), add("B")]],
    ["remove both", "convictions:\n  # one\n  - A\n  # two\n  - B\n", [drop(1), drop(0)]],
    ["remove, add, remove", "convictions:\n  - A\n  # two\n  - B\n", [drop(1), add("C"), drop(0)]],
    ["add, then remove an older one", "convictions:\n  # one\n  - A\n", [add("B"), drop(0), drop(0)]],
  ])("one undo takes back a whole stretch around comments: %s", (_name, section, steps) => {
    for (const before of [wrap(section), wrap(section).replace(/\n/g, "\r\n")]) {
      let after = before;
      let changes = {};
      for (const step of steps) {
        const next = step(after);
        changes = mergeChanges(changes, diffStory(after, next));
        after = next;
      }
      const text = writeReceipts(after, [receipt(1, "edit", changes)]);
      const undone = undoLast(text);
      expect(undone).toMatchObject({ ok: true, text: before });
      if (undone.ok) expect(redoReceipt(undone.text, undone.undone)).toMatchObject({ ok: true, text });
    }
  });

  it("works on the last line of a file that doesn't end in a line break", () => {
    const before = `${wrap("")}convictions:\n  - A`;
    const after = removeConviction(before, 0);
    const undone = undoLast(writeReceipts(after, [receipt(1, "edit", diffStory(before, after))]));
    expect(undone).toMatchObject({ ok: true, text: `${before}\n` });
    if (undone.ok) expect(redoReceipt(undone.text, undone.undone).ok).toBe(true);
  });

  it("says what was added and removed", () => {
    const words = (before: string, change: (t: string) => string) => describeChanges(diffStory(wrap(before), change(wrap(before))));
    const sewing = "specialties:\n  craft: [Sewing]\n";
    expect(words("", craft("Sewing"))).toBe("Specialties: + Craft (Sewing)");
    expect(words(sewing, without("Sewing"))).toBe("Specialties: − Craft (Sewing)");
    expect(words("", (t) => addSpecialty(t, "animal_ken", "Dogs"))).toBe("Specialties: + Animal Ken (Dogs)");
    expect(words("", add("Never harm a child", "Ellie"))).toBe("Convictions: + Never harm a child");
    expect(words("convictions:\n  - Never harm a child\n", drop(0))).toBe("Convictions: − Never harm a child");
    expect(words("convictions:\n  - A\n  - A\n", drop(1))).toBe("Convictions: − A");
    expect(words("convictions:\n  - conviction: A\n    touchstone: T\n", (t) => t.replace(": T", ": Ellie"))).toBe("Convictions: updated");
  });

  it("undo stops when the section was edited since", () => {
    const before = wrap("convictions:\n  - A\n");
    const after = addConviction(before, "B", "");
    const changed = writeReceipts(after.replace("- B", "- C"), [receipt(1, "edit", diffStory(before, after))]);
    expect(undoLast(changed)).toEqual({ ok: false, message: "Convictions changed since, so `undo` stops here" });
  });
});

describe("a changed advantage in words (1.14)", () => {
  const at = (body: string) => `sheet: 1.05\nname: Ana\nclan: Brujah\n${body}${disciplinesSection()}`;
  const start = at("backgrounds:\n  Haven: 2\n  Herd: 3\n");
  const words = (after: string, isNamed?: (n: string) => boolean) => describeChanges(diffStory(start, after), isNamed);

  it("dots, up and down, and a new name", () => {
    expect(words(editAdvantage(start, "backgrounds", "Haven", { dots: 3 }))).toBe("Backgrounds: Haven 2 → 3");
    expect(words(editAdvantage(start, "backgrounds", "Herd", { dots: 2 }))).toBe("Backgrounds: Herd 3 → 2");
    expect(words(editAdvantage(start, "backgrounds", "Haven", { name: "Safe House" }))).toBe("Backgrounds: + Safe House, − Haven");
  });
  it("a raise that is named already is left out; a lowering never is", () => {
    expect(words(editAdvantage(start, "backgrounds", "Haven", { dots: 3 }), () => true)).toBe("");
    expect(words(editAdvantage(start, "backgrounds", "Herd", { dots: 2 }), () => true)).toBe("Backgrounds: Herd 3 → 2");
  });
});

describe("damage that turns superficial boxes aggravated (2.0)", () => {
  const back = (before: string, after: string, track: "health" | "willpower") => {
    const text = writeReceipts(after, [receipt(1, "damage", diffSheets(sheetOf(before), sheetOf(after)))]);
    const undone = undoLast(text);
    if (!undone.ok) throw new Error(undone.message);
    return { text, undone, now: sheetOf(undone.text).tracking[track] };
  };

  it.each(["health", "willpower"] as const)("undo and redo of %s damage give both numbers back", (track) => {
    const before = small(`${track}: { max: 5, superficial: 3, aggravated: 0 }`);
    const { text, undone, now } = back(before, setTrack(before, track, { superficial: 0, aggravated: 5 }), track);
    expect(now).toMatchObject({ superficial: 3, aggravated: 0 });
    expect(redoReceipt(undone.text, undone.undone)).toMatchObject({ ok: true, text });
  });

  it("the maximum and the damage changed in one stretch both come back", () => {
    const before = small("health: { max: 5, superficial: 3, aggravated: 0 }");
    const after = setTrack(setTrackMax(before, "health", 6), "health", { superficial: 0, aggravated: 6 });
    const { text, undone, now } = back(before, after, "health");
    expect(now).toMatchObject({ max: 5, superficial: 3, aggravated: 0 });
    expect(redoReceipt(undone.text, undone.undone)).toMatchObject({ ok: true, text });
  });
});
