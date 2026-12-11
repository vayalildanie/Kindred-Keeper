import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeChanges, diffLists, diffSheets, mergeChanges, redoReceipt, undoLast } from "@/lib/sheet/changes";
import { readLists, rebuildDisciplines } from "@/lib/sheet/disciplines-section";
import { removeAdvantage } from "@/lib/sheet/advantage-edits";
import { setClan, setDisciplineDots, setNotes, setStoryText, setTrack, setTracked, setTrait } from "@/lib/sheet/edit";
import { diffStory } from "@/lib/sheet/story-changes";
import { readSheet } from "@/lib/sheet/read";
import { writeReceipts, type SavedReceipt } from "@/lib/sheet/receipts";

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
