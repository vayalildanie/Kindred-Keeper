import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STARTER_TEXT, useActiveSheet, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { createSheet, getActiveKey, listSheets, loadText, setActiveKey, setLocked } from "@/lib/storage/sheets";
import { as104 } from "../sheet/open";

const MARGUERITE = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

function loaded(result: { current: ActiveSheet | null }): ActiveSheet {
  expect(result.current).not.toBeNull();
  return result.current as ActiveSheet;
}

function withMarguerite() {
  const key = createSheet(MARGUERITE);
  setActiveKey(key);
  return key;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("useActiveSheet", () => {
  it("creates the starter character when storage is empty", () => {
    const { result } = renderHook(() => useActiveSheet());
    const c = loaded(result);
    expect(c.sheet.name).toBe("New character");
    expect(c.text.startsWith(STARTER_TEXT)).toBe(true);
    expect(listSheets()).toHaveLength(1);
    expect(getActiveKey()).toBe(c.storageKey);
    expect(c.saveState).toBe("saved");
  });

  it("loads the active character with its warnings", () => {
    const key = withMarguerite();
    const c = loaded(renderHook(() => useActiveSheet()).result);
    expect(c.storageKey).toBe(key);
    expect(c.sheet.name).toBe("Marguerite Vale");
    expect(c.warnings.map((w) => w.code)).toEqual(["out-of-clan"]);
  });

  it("setHunger edits only that value in the stored text", () => {
    const key = withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(3));
    expect(loaded(result).sheet.tracking.hunger).toBe(3);
    expect(loadText(key)).toBe(MARGUERITE.replace("  hunger: 2", "  hunger: 3"));
  });

  it("hunger is clamped to 0-5", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(9));
    expect(loaded(result).sheet.tracking.hunger).toBe(5);
  });

  it("raising Stamina moves a max that matched the formula", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("attributes", "stamina", 4));
    expect(loaded(result).sheet.tracking.health.max).toBe(7);
  });

  it("track, max, humanity, stains and xp", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    const a = () => loaded(result).actions;
    act(() => a().setTrack("willpower", { superficial: 2, aggravated: 1 }));
    act(() => a().setTrackMax("health", 8));
    act(() => a().setStains(2));
    act(() => a().setHumanity(9));
    act(() => a().setXpEarned(20));
    const t = loaded(result).sheet.tracking;
    expect(t.willpower).toMatchObject({ superficial: 2, aggravated: 1 });
    expect(t.health.max).toBe(8);
    expect(t.humanity).toEqual({ rating: 9, stains: 1 });
    expect(t.experience.earned).toBe(20);
  });

  it("switchTo an unknown key returns false and keeps the character", () => {
    const key = withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    let ok = true;
    act(() => {
      ok = loaded(result).actions.switchTo("kk.sheet.nope");
    });
    expect(ok).toBe(false);
    expect(loaded(result).storageKey).toBe(key);
  });

  it("switchTo another character", () => {
    withMarguerite();
    const other = createSheet(as104("name: Bo\nclan: Gangrel\n"));
    const { result } = renderHook(() => useActiveSheet());
    act(() => {
      loaded(result).actions.switchTo(other);
    });
    expect(loaded(result).sheet.name).toBe("Bo");
    expect(getActiveKey()).toBe(other);
  });

  it("a failed save keeps the change on screen and says so (Review Focus 1)", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(() => act(() => loaded(result).actions.setHunger(4))).not.toThrow();
    expect(loaded(result).sheet.tracking.hunger).toBe(4);
    expect(loaded(result).saveState).toBe("unsaved");
    vi.restoreAllMocks();
    act(() => loaded(result).actions.setHunger(1));
    expect(loaded(result).saveState).toBe("saved");
  });

  it("applyText reports whether the new text was saved, held unsaved, or refused (v1.02)", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    const before = loaded(result).text;
    let r = "";
    act(() => {
      r = loaded(result).actions.applyText("name: [broken");
    });
    expect(r).toBe("refused");
    expect(loaded(result).text).toBe(before);
    expect(loaded(result).editError).toMatch(/doesn't open/);
    act(() => {
      r = loaded(result).actions.applyText(before.replace(/hunger: \d/, "hunger: 4"));
    });
    expect(r).toBe("saved");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => {
      r = loaded(result).actions.applyText(before);
    });
    expect(r).toBe("unsaved");
  });

  it("storage unusable from the start: starter in memory, unsaved", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("denied");
    });
    const c = loaded(renderHook(() => useActiveSheet()).result);
    expect(c.storageKey).toBeNull();
    expect(c.saveState).toBe("unsaved");
    expect(c.sheet.name).toBe("New character");
  });

  it("lock persists", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setLocked(true));
    expect(loaded(result).locked).toBe(true);
    expect(localStorage.getItem("kk.locked")).toBe("1");
  });
});

describe("useActiveSheet: values in an unexpected shape (final review I2)", () => {
  it("a tap on a value the editor can't change explains instead of throwing", () => {
    seedOdd();
    const { result } = renderHook(() => useActiveSheet());
    expect(() => act(() => loaded(result).actions.setHunger(3))).not.toThrow();
    expect(loaded(result).editError).toMatch(/hunger/i);
    expect(loaded(result).sheet.tracking.hunger).toBe(1);
    act(() => loaded(result).actions.setStains(1));
    expect(loaded(result).editError).toBeNull();
  });
});

function seedOdd() {
  const key = createSheet(as104("name: Odd\nclan: Brujah\ntracking:\n  hunger: { now: 2 }\n"));
  setActiveKey(key);
}

describe("lock in the store (v1.01): build values ignored, play values saved", () => {
  it("while locked, dots, maximums, experience and clan don't change, even called directly", () => {
    const key = withMarguerite();
    setLocked(true);
    const { result } = renderHook(() => useActiveSheet());
    const before = loadText(key);
    act(() => {
      const a = loaded(result).actions;
      a.setTrait("attributes", "wits", 5);
      a.setTrackMax("health", 9);
      a.setXpEarned(40);
      a.setClan("Brujah");
    });
    expect(loadText(key)).toBe(before);
    expect(loaded(result).sheet.clan.key).toBe("toreador");
  });

  it("while locked, Hunger still changes and saves", () => {
    const key = withMarguerite();
    setLocked(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(4));
    expect(loadText(key)).toContain("  hunger: 4\n");
  });
});

describe("tap journal (one undo history)", () => {
  it("records each tap that changes the text, with a label and the text before and after", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    const before = loaded(result).text;
    act(() => loaded(result).actions.setHunger(4));
    act(() => loaded(result).actions.setTrack("health", { superficial: 2, aggravated: 1 }));
    const taps = loaded(result).taps;
    expect(taps.map((t) => t.label)).toEqual(["Hunger 4", "Health 2 superficial, 1 aggravated"]);
    expect(taps[0].before).toBe(before);
    expect(taps[1].before).toBe(taps[0].after);
    expect(taps[1].after).toBe(loaded(result).text);
    expect(taps[1].seq).toBeGreaterThan(taps[0].seq);
  });

  it("a tap that changes nothing, and a command's applyText, are not taps", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    const hunger = loaded(result).sheet.tracking.hunger;
    act(() => loaded(result).actions.setHunger(hunger));
    act(() => void loaded(result).actions.applyText(loaded(result).text.replace(/^(\s*)hunger: \d+/m, "$1hunger: 5")));
    expect(loaded(result).taps).toEqual([]);
  });

  it("loading (import reload, switching character) starts the journal afresh", () => {
    withMarguerite();
    const other = createSheet(MARGUERITE);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(4));
    act(() => loaded(result).actions.reload());
    expect(loaded(result).taps).toEqual([]);
    act(() => loaded(result).actions.setHunger(3));
    act(() => void loaded(result).actions.switchTo(other));
    expect(loaded(result).taps).toEqual([]);
  });

  it("keeps the last 30 taps", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    for (let i = 0; i < 35; i++) act(() => loaded(result).actions.setHunger(i % 2 ? 1 : 4));
    expect(loaded(result).taps).toHaveLength(30);
  });
});

describe("a character saved before 1.04 (Review Focus 5)", () => {
  it("as the active one: the store opens the next 1.04 character without throwing", () => {
    const good = createSheet(MARGUERITE);
    localStorage.setItem("kk.sheet.old-1", "sheet: kindredkeeper/1\nname: Old Ana\nclan: Brujah\n");
    setActiveKey("kk.sheet.old-1");
    const { result } = renderHook(() => useActiveSheet());
    expect(loaded(result).sheet.name).toBe("Marguerite Vale");
    expect(getActiveKey()).toBe(good);
  });
  it("when it's the only one: a new blank character", () => {
    localStorage.setItem("kk.sheet.old-1", "sheet: kindredkeeper/1\nname: Old Ana\nclan: Brujah\n");
    localStorage.setItem("kk.sheet.index", JSON.stringify([{ storageKey: "kk.sheet.old-1", id: "kk-111111", name: "Old Ana" }]));
    setActiveKey("kk.sheet.old-1");
    const { result } = renderHook(() => useActiveSheet());
    expect(loaded(result).sheet.name).toBe("New character");
  });
});

describe("setBloodPotency in the store", () => {
  it("unlocked: sets it and records a tap named Blood Potency N", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setBloodPotency(3));
    expect(loaded(result).sheet.bloodPotency).toBe(3);
    expect(loaded(result).taps.at(-1)?.label).toBe("Blood Potency 3");
  });

  it("clamps to 0-10", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setBloodPotency(12));
    expect(loaded(result).sheet.bloodPotency).toBe(10);
    act(() => loaded(result).actions.setBloodPotency(-1));
    expect(loaded(result).sheet.bloodPotency).toBe(0);
  });

  it("locked: nothing changes", () => {
    withMarguerite();
    setLocked(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setBloodPotency(3));
    expect(loaded(result).sheet.bloodPotency).toBe(1);
    expect(loaded(result).taps).toEqual([]);
  });
});

describe("setDisciplineDots in the store (Powers stage 1)", () => {
  const presence = (c: ActiveSheet) => c.sheet.disciplines.find((d) => d.key === "presence")!.dots;

  it("sets the dots and records a tap named after the Discipline", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setDisciplineDots("presence", 3));
    expect(presence(loaded(result))).toBe(3);
    expect(loaded(result).taps.at(-1)?.label).toBe("Presence 3");
  });

  it("clamps to 0-5", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setDisciplineDots("auspex", 9));
    expect(loaded(result).sheet.disciplines.find((d) => d.key === "auspex")!.dots).toBe(5);
  });

  it("does nothing while locked", () => {
    withMarguerite();
    setLocked(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setDisciplineDots("presence", 3));
    expect(presence(loaded(result))).toBe(2);
    expect(loaded(result).taps).toEqual([]);
  });

  it("a shape the editor can't change leaves the text alone and explains", () => {
    const key = createSheet(MARGUERITE.replace("  auspex:\n    dots: 1", "  auspex:\n    dots: [1]"));
    setActiveKey(key);
    const { result } = renderHook(() => useActiveSheet());
    const before = loaded(result).text;
    act(() => loaded(result).actions.setDisciplineDots("auspex", 2));
    expect(loaded(result).text).toBe(before);
    expect(loaded(result).editError).toMatch(/Can't change/);
  });
});

describe("spending experience (a session)", () => {
  // Marguerite: Strength 1, Presence 2, experience 15 earned / 15 spent.
  const spent = (c: ActiveSheet) => c.sheet.tracking.experience.spent;
  const presence = (c: ActiveSheet) => c.sheet.disciplines.find((d) => d.key === "presence")!.dots;

  it("spending: a raise charges and writes spent in the same tap; undo takes both back", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    expect(loaded(result).spending?.startSpent).toBe(15);
    act(() => loaded(result).actions.setTrait("attributes", "strength", 3)); // 2×5 + 3×5 = 25
    expect(spent(loaded(result))).toBe(40);
    expect(loaded(result).taps).toHaveLength(1);
    const tap = loaded(result).taps.at(-1)!;
    expect(tap.before).toContain("experience: { earned: 15, spent: 15 }");
    expect(tap.after).toContain("experience: { earned: 15, spent: 40 }");
    // The roll log's undo puts a tap's `before` text back: one step takes back the dots and the XP.
    act(() => void loaded(result).actions.applyText(tap.before));
    expect(loaded(result).sheet.attributes.strength).toBe(1);
    expect(spent(loaded(result))).toBe(15);
  });

  it("lowering a raise from this session refunds; lowering below the start is free", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setTrait("attributes", "strength", 3));
    act(() => loaded(result).actions.setTrait("attributes", "strength", 2));
    expect(spent(loaded(result))).toBe(25);
    act(() => loaded(result).actions.setTrait("attributes", "strength", 1));
    expect(spent(loaded(result))).toBe(15);
    act(() => loaded(result).actions.setDisciplineDots("presence", 1));
    expect(presence(loaded(result))).toBe(1);
    expect(spent(loaded(result))).toBe(15);
    act(() => loaded(result).actions.setDisciplineDots("presence", 2));
    expect(spent(loaded(result))).toBe(15);
  });

  it("Blood Potency and Disciplines are charged too", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setBloodPotency(2)); // 20
    act(() => loaded(result).actions.setDisciplineDots("presence", 3)); // in clan: 15
    expect(spent(loaded(result))).toBe(15 + 20 + 15);
  });

  it("switch off: raises are free", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setSpending(false));
    expect(loaded(result).spending).toBeNull();
    act(() => loaded(result).actions.setTrait("attributes", "strength", 3));
    expect(loaded(result).sheet.attributes.strength).toBe(3);
    expect(spent(loaded(result))).toBe(15);
  });

  it("locking, switching character or reloading turns spending off; unlocking doesn't resume it", () => {
    withMarguerite();
    const other = createSheet(as104("name: Other\nclan: Brujah\n"));
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setLocked(true));
    expect(loaded(result).spending).toBeNull();
    act(() => loaded(result).actions.setLocked(false));
    expect(loaded(result).spending).toBeNull();

    act(() => loaded(result).actions.setSpending(true));
    act(() => void loaded(result).actions.switchTo(other));
    expect(loaded(result).spending).toBeNull();

    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.reload());
    expect(loaded(result).spending).toBeNull();
  });

  it("locked: setSpending(true) does nothing", () => {
    withMarguerite();
    setLocked(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    expect(loaded(result).spending).toBeNull();
  });

  it("an undo back past the session's start restarts the session there (final review I1)", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setTrait("attributes", "strength", 3)); // 25: spent 40
    const bought = loaded(result).taps.at(-1)!;
    act(() => loaded(result).actions.setSpending(false));
    act(() => loaded(result).actions.setSpending(true)); // start: Strength 3, spent 40
    act(() => void loaded(result).actions.applyText(bought.before)); // undo: Strength 1, spent 15
    expect(loaded(result).spending?.start.attributes.strength).toBe(1);
    expect(loaded(result).spending?.startSpent).toBe(15);
    act(() => loaded(result).actions.setTrait("attributes", "strength", 2)); // 10
    expect(spent(loaded(result))).toBe(25);
    act(() => loaded(result).actions.setTrait("attributes", "dexterity", 4)); // 20
    expect(spent(loaded(result))).toBe(45);
  });

  it("an undo of a free correction made before the session never bills it to a later raise (final review I1)", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("attributes", "dexterity", 1)); // spending off: free
    const correction = loaded(result).taps.at(-1)!;
    act(() => loaded(result).actions.setSpending(true)); // start: Dexterity 1, spent 15
    act(() => void loaded(result).actions.applyText(correction.before)); // undo: Dexterity 3, spent 15
    expect(loaded(result).spending?.start.attributes.dexterity).toBe(3);
    act(() => loaded(result).actions.setBloodPotency(2)); // 20
    expect(spent(loaded(result))).toBe(35);
  });

  it("an undo inside the session keeps it: what's left is still listed against the same start", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setTrait("attributes", "strength", 3)); // 25: spent 40
    act(() => loaded(result).actions.setTrait("attributes", "dexterity", 4)); // 20: spent 60
    act(() => void loaded(result).actions.applyText(loaded(result).taps.at(-1)!.before));
    expect(spent(loaded(result))).toBe(40);
    expect(loaded(result).spending?.start.attributes.strength).toBe(1);
    expect(loaded(result).spending?.startSpent).toBe(15);
  });

  it("a session is never saved: a fresh load starts with it off", () => {
    withMarguerite();
    const first = renderHook(() => useActiveSheet());
    act(() => loaded(first.result).actions.setSpending(true));
    const second = renderHook(() => useActiveSheet());
    expect(loaded(second.result).spending).toBeNull();
  });
});
