import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRollLog } from "@/components/neon/use-roll-log";
import { useActiveSheet, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { loadText, saveText, setLocked } from "@/lib/storage/sheets";
import { seedMarguerite } from "./helpers";

/** Dice faces the next rolls give, in order (then 7s). */
let faces: number[] = [];
beforeEach(() => {
  localStorage.clear();
  faces = [];
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    a[0] = (faces.length ? faces.shift()! : 7) - 1;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
});
afterEach(() => vi.restoreAllMocks());

function app() {
  const h = renderHook(() => {
    const a = useActiveSheet();
    return { a, log: useRollLog(a) };
  });
  const a = () => h.result.current.a as ActiveSheet;
  const run = (line: string) => act(() => void h.result.current.log.run(line));
  return { h, a, run, log: () => h.result.current.log };
}

describe("receipts in the file (1.05)", () => {
  it("refuses a roll while unlocked, and saves nothing", () => {
    const key = seedMarguerite();
    setLocked(false);
    const { run, log } = app();
    const before = loadText(key);
    run("(dex, stealth)");
    expect(log().entries[0]).toMatchObject({ kind: "error", text: "Unlocked for editing. Lock to roll." });
    expect(loadText(key)).toBe(before);
  });

  it("a command writes its receipt into the file with what it changed", () => {
    seedMarguerite();
    const { run, a } = app();
    faces = [3];
    run("rouse");
    expect(a().sheet.receipts).toMatchObject([{ no: 1, kind: "rouse", input: "rouse", changes: { hunger: [2, 3] } }]);
  });

  it("runs xp while locked, and undoes it", () => {
    seedMarguerite();
    const { run, a } = app();
    run("xp 5");
    expect(a().sheet.tracking.experience.earned).toBe(20);
    run("undo");
    expect(a().sheet.tracking.experience.earned).toBe(15);
    expect(a().sheet.receipts).toEqual([]);
  });

  it("a roll survives a reload: a fresh app on the same storage shows it and undoes it", () => {
    seedMarguerite();
    faces = [3];
    app().run("rouse");
    const second = app();
    expect(second.log().entries[0]).toMatchObject({ id: 1, input: "rouse", kind: "rouse" });
    second.run("undo");
    expect(second.a().sheet.tracking.hunger).toBe(2);
    expect(second.log().notice).toBe("Undid rouse");
  });

  it("willpower after a reload re-rolls the saved roll, once, and names it", () => {
    seedMarguerite();
    faces = [1, 1, 1, 1, 1, 1, 1];
    app().run("(dex, stealth)");
    const second = app();
    second.run("willpower");
    expect(second.log().entries[0]).toMatchObject({ kind: "roll", rerollOf: 1 });
    second.run("willpower");
    expect(second.log().entries[0].kind).toBe("error");
  });

  it("a Blood Surge waits across a reload and the next roll uses it", () => {
    seedMarguerite();
    faces = [8];
    app().run("bs");
    const second = app();
    expect(second.log().surge).toBeGreaterThan(0);
    second.run("(dex)");
    expect(second.log().surge).toBe(0);
    second.run("undo");
    expect(second.log().surge).toBeGreaterThan(0);
    expect(second.log().notice).toMatch(/Blood Surge \+\d waits again/);
  });

  it("(3); rouse; dmg 1 leaves three receipts, undone newest first (Review Focus 3)", () => {
    seedMarguerite();
    const { run, a } = app();
    faces = [7, 7, 7, 3];
    run("(3); rouse; dmg 1");
    expect(a().sheet.receipts.map((r) => r.input)).toEqual(["(3)", "rouse", "dmg 1"]);
    run("undo");
    expect(a().sheet.receipts.map((r) => r.input)).toEqual(["(3)", "rouse"]);
    run("undo");
    expect(a().sheet.tracking.hunger).toBe(2);
    run("undo");
    expect(a().sheet.receipts).toEqual([]);
  });

  it("undo of a spending session from play takes back every raise and the experience, while preserving notes", () => {
    seedMarguerite();
    setLocked(false);
    const { run, a } = app();
    act(() => a().actions.setNotes("Before spending"));
    act(() => a().actions.setSpending(true));
    act(() => a().actions.setTrait("attributes", "strength", 3));
    act(() => a().actions.removeAdvantage("flaws", "Prey Exclusion (Mortals)"));
    act(() => a().actions.setNotes("During spending\nLine 2"));
    const reloaded = app();
    act(() => reloaded.a().actions.setLocked(true));
    expect(reloaded.a().sheet.tracking.experience.spent).toBe(40);
    expect(reloaded.a().sheet.receipts[0].result).toContain("Strength 1 → 3 (25 XP). 25 spent");
    expect(reloaded.a().sheet.receipts[0].result).toContain("Flaws: − Prey Exclusion (Mortals)");
    reloaded.run("undo");
    expect(reloaded.a().sheet.attributes.strength).toBe(1);
    expect(reloaded.a().sheet.flaws.map((f) => f.name)).toEqual(["Prey Exclusion (Mortals)", "Enemy (Rival Singer)"]);
    expect(reloaded.a().sheet.tracking.experience.spent).toBe(15);
    expect(reloaded.a().sheet.notes).toBe("During spending\nLine 2");
    reloaded.run("redo");
    expect(reloaded.a().sheet.attributes.strength).toBe(3);
    expect(reloaded.a().sheet.flaws.map((f) => f.name)).toEqual(["Enemy (Rival Singer)"]);
    expect(reloaded.a().sheet.tracking.experience.spent).toBe(40);
    expect(reloaded.a().sheet.notes).toBe("During spending\nLine 2");
  });

  it("undo stops at a value changed since, naming it", () => {
    seedMarguerite();
    const { run, a, log } = app();
    faces = [3];
    run("rouse");
    act(() => void a().actions.applyText(a().text.replace(/^(\s*)hunger: \d/m, "$1hunger: 5")));
    run("undo");
    expect(log().entries[0]).toMatchObject({ kind: "error", text: "Hunger is 5 now, not 3, so `undo` stops here" });
  });

  it("clear empties the view, but undo still works and a reload shows them again", () => {
    seedMarguerite();
    const { run, a, log } = app();
    faces = [3];
    run("rouse");
    run("clear");
    expect(log().entries.filter((e) => e.kind !== "set" || e.text !== "Receipts cleared")).toEqual([]);
    expect(a().sheet.receipts).toHaveLength(1);
    expect(app().log().entries).toHaveLength(1);
    run("undo");
    expect(a().sheet.tracking.hunger).toBe(2);
  });

  it("help and refused commands are shown but not saved", () => {
    seedMarguerite();
    const { run, a, log } = app();
    run("help");
    run("banana");
    expect(log().entries.map((e) => e.kind)).toEqual(["error", "help"]);
    expect(a().sheet.receipts).toEqual([]);
  });

  it("undo still takes back a heal receipt saved by an older version (v1.08)", () => {
    const key = seedMarguerite();
    const first = app();
    const before = first.a().sheet.tracking.health;
    first.run("dmg 2");
    const saved = loadText(key)!;
    const older = saved.replace("dmg 2", "heal 1");
    expect(older).not.toBe(saved);
    saveText(key, older);
    const second = app();
    second.run("undo");
    expect(second.a().sheet.tracking.health).toEqual(before);
    expect(second.log().notice).toBe("Undid heal 1");
  });
});
