import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STARTER_TEXT, useActiveSheet, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { parseCommand } from "@/lib/rules/command";
import { runCommand } from "@/lib/rules/run-command";
import { redoReceipt, undoLast } from "@/lib/sheet/changes";
import { readSheet } from "@/lib/sheet/read";
import { createSheet, getActiveKey, listSheets, loadText, setActiveKey, setLocked } from "@/lib/storage/sheets";
import { as104 } from "../sheet/open";

const MARGUERITE = readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8");

function loaded(result: { current: ActiveSheet | null }): ActiveSheet {
  expect(result.current).not.toBeNull();
  return result.current as ActiveSheet;
}

function withMarguerite(locked = false) {
  const key = createSheet(MARGUERITE);
  setActiveKey(key);
  setLocked(locked);
  return key;
}

const receipts = (c: ActiveSheet) => c.sheet.receipts;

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

  it("setHunger edits only that value in the stored text, and adds its receipt at the end", () => {
    const key = withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(3));
    expect(loaded(result).sheet.tracking.hunger).toBe(3);
    expect(loadText(key)!.startsWith(MARGUERITE.replace("  hunger: 2", "  hunger: 3"))).toBe(true);
    expect(receipts(loaded(result))).toHaveLength(1);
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

  it("starts locked when nothing is stored", () => {
    const key = createSheet(MARGUERITE);
    setActiveKey(key);
    expect(localStorage.getItem("kk.locked")).toBeNull();
    expect(loaded(renderHook(() => useActiveSheet()).result).locked).toBe(true);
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

describe("receipts for taps while locked", () => {
  it("a Hunger tap is a receipt naming the change", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(4));
    expect(receipts(loaded(result))).toMatchObject([{ no: 1, kind: "tap", result: "Tap: Hunger 2 → 4", changes: { hunger: [2, 4] } }]);
    expect(receipts(loaded(result))[0].open).toBeUndefined();
  });

  it("taps on the same value in a row merge into one receipt", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(3));
    act(() => loaded(result).actions.setHunger(4));
    act(() => loaded(result).actions.setHunger(5));
    expect(receipts(loaded(result))).toMatchObject([{ kind: "tap", changes: { hunger: [2, 5] } }]);
    act(() => loaded(result).actions.setStains(2));
    expect(receipts(loaded(result))).toHaveLength(2);
  });

  it("a tap back where it began leaves no receipt; a tap that changes nothing adds none", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setHunger(3));
    act(() => loaded(result).actions.setHunger(2));
    act(() => loaded(result).actions.setHunger(2));
    expect(receipts(loaded(result))).toEqual([]);
  });

  it("a command's applyText adds no receipt of its own", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => void loaded(result).actions.applyText(loaded(result).text.replace(/^(\s*)hunger: \d+/m, "$1hunger: 5")));
    expect(receipts(loaded(result))).toEqual([]);
  });
});

describe("an editing stretch (unlocked, spending off)", () => {
  it("edits gather in one open receipt; locking closes it", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("skills", "stealth", 3));
    act(() => loaded(result).actions.setClan("Brujah"));
    expect(receipts(loaded(result))).toMatchObject([{ kind: "edit", open: true, changes: { "skills.stealth": [2, 3], clan: ["Toreador", "Brujah"] } }]);
    act(() => loaded(result).actions.setLocked(true));
    const [r] = receipts(loaded(result));
    expect(r.open).toBeUndefined();
    expect(r.result).toBe("Edited while unlocked: Stealth 2 → 3, Clan Toreador → Brujah");
  });

  it("a Hunger tap while unlocked joins the open receipt", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("skills", "stealth", 3));
    act(() => loaded(result).actions.setHunger(4));
    expect(receipts(loaded(result))).toHaveLength(1);
    expect(receipts(loaded(result))[0].changes).toEqual({ "skills.stealth": [2, 3], hunger: [2, 4] });
  });

  it("a raise then lowered back leaves no receipt", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("skills", "stealth", 3));
    act(() => loaded(result).actions.setTrait("skills", "stealth", 2));
    expect(receipts(loaded(result))).toEqual([]);
  });

  it("switching character closes the stretch on the character being left (Review Focus 4)", () => {
    const first = withMarguerite();
    const other = createSheet(as104("name: Bo\nclan: Gangrel\n"));
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("skills", "stealth", 3));
    act(() => void loaded(result).actions.switchTo(other));
    expect(receipts(loaded(result))).toEqual([]);
    expect(loadText(first)).toMatch(/Edited while unlocked: Stealth 2 → 3/);
    expect(loadText(first)).not.toMatch(/open: true/);
  });

  it("a reload with an open edit receipt resumes it, unlocked", () => {
    withMarguerite();
    const first = renderHook(() => useActiveSheet());
    act(() => loaded(first.result).actions.setTrait("skills", "stealth", 3));
    localStorage.setItem("kk.locked", "1");
    const second = renderHook(() => useActiveSheet());
    expect(loaded(second.result).locked).toBe(false);
    act(() => loaded(second.result).actions.setTrait("skills", "brawl", 1));
    expect(receipts(loaded(second.result))).toHaveLength(1);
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
  it("unlocked: sets it", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setBloodPotency(3));
    expect(loaded(result).sheet.bloodPotency).toBe(3);
  });

  it("clamps to the generation's range (12th: 1 to 3)", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setBloodPotency(12));
    expect(loaded(result).sheet.bloodPotency).toBe(3);
    act(() => loaded(result).actions.setBloodPotency(-1));
    expect(loaded(result).sheet.bloodPotency).toBe(1);
  });

  it("locked: nothing changes", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setBloodPotency(3));
    expect(loaded(result).sheet.bloodPotency).toBe(1);
    expect(receipts(loaded(result))).toEqual([]);
  });
});

describe("setDisciplineDots in the store (Powers stage 1)", () => {
  const presence = (c: ActiveSheet) => c.sheet.disciplines.find((d) => d.key === "presence")!.dots;

  it("sets the dots", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setDisciplineDots("presence", 3));
    expect(presence(loaded(result))).toBe(3);
  });

  it("clamps to 0-5", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setDisciplineDots("auspex", 9));
    expect(loaded(result).sheet.disciplines.find((d) => d.key === "auspex")!.dots).toBe(5);
  });

  it("does nothing while locked", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setDisciplineDots("presence", 3));
    expect(presence(loaded(result))).toBe(2);
    expect(receipts(loaded(result))).toEqual([]);
  });

  it("a shape the editor can't change leaves the text alone and explains", () => {
    const key = createSheet(MARGUERITE.replace("  auspex:\n    dots: 1", "  auspex:\n    dots: [1]"));
    setActiveKey(key);
    setLocked(false);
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

  it("each raise charges and updates one open spend receipt; switching off closes it with the price", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    expect(loaded(result).spending?.startSpent).toBe(15);
    act(() => loaded(result).actions.setTrait("attributes", "strength", 3)); // 2×5 + 3×5 = 25
    act(() => loaded(result).actions.setDisciplineDots("presence", 3)); // in clan: 15
    expect(spent(loaded(result))).toBe(55);
    expect(receipts(loaded(result))).toMatchObject([
      { kind: "spend", open: true, input: "spending session", changes: { "attributes.strength": [1, 3], "experience.spent": [15, 55], "disciplines.presence.dots": [2, 3] } },
    ]);
    act(() => loaded(result).actions.setSpending(false));
    const [r] = receipts(loaded(result));
    expect(r.open).toBeUndefined();
    expect(r.result).toBe("Strength 1 → 3 (25 XP), Presence 2 → 3 (15 XP). 40 spent");
  });

  it("switching spending on closes the open edit receipt first", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setTrait("skills", "stealth", 3));
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setTrait("attributes", "strength", 2));
    expect(receipts(loaded(result)).map((r) => [r.kind, r.open ?? false])).toEqual([["edit", false], ["spend", true]]);
    expect(loaded(result).spending?.start.skills.stealth).toBe(3);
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
    expect(receipts(loaded(result))).toEqual([]);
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

  it("setClan is ignored while spending and works after", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setClan("Brujah"));
    expect(loaded(result).sheet.clan.key).toBe("toreador");
    act(() => loaded(result).actions.setSpending(false));
    act(() => loaded(result).actions.setClan("Brujah"));
    expect(loaded(result).sheet.clan.key).toBe("brujah");
  });

  it("locking or switching character ends spending; unlocking doesn't resume it", () => {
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
  });

  it("locked: setSpending(true) does nothing", () => {
    withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    expect(loaded(result).spending).toBeNull();
  });

  it("a reload with an open spend receipt resumes spending with the same start", () => {
    withMarguerite();
    const first = renderHook(() => useActiveSheet());
    act(() => loaded(first.result).actions.setSpending(true));
    act(() => loaded(first.result).actions.setTrait("attributes", "strength", 3)); // 25
    const second = renderHook(() => useActiveSheet());
    const c = loaded(second.result);
    expect(c.locked).toBe(false);
    expect(c.spending?.start.attributes.strength).toBe(1);
    expect(c.spending?.startSpent).toBe(15);
    act(() => loaded(second.result).actions.setTrait("attributes", "dexterity", 4)); // 20
    expect(spent(loaded(second.result))).toBe(60);
    expect(receipts(loaded(second.result))).toHaveLength(1);
  });

  it("starting a session with nothing bought leaves no receipt", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setSpending(false));
    expect(receipts(loaded(result))).toEqual([]);
  });

  it("setNotes saves immediately in locked, unlocked, and spending modes without creating receipts or touching spent XP", () => {
    const key = withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());

    act(() => loaded(result).actions.setNotes("Locked note"));
    expect(loaded(result).sheet.notes).toBe("Locked note");
    expect(receipts(loaded(result))).toEqual([]);

    act(() => loaded(result).actions.setLocked(false));
    act(() => loaded(result).actions.setNotes("Unlocked note\nLine 2"));
    expect(loaded(result).sheet.notes).toBe("Unlocked note\nLine 2");
    expect(receipts(loaded(result))).toEqual([]);

    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setNotes("Spending note"));
    expect(loaded(result).sheet.notes).toBe("Spending note");
    expect(spent(loaded(result))).toBe(15);
    expect(receipts(loaded(result))).toEqual([]);

    const fresh = renderHook(() => useActiveSheet());
    expect(loaded(fresh.result).sheet.notes).toBe("Spending note");
    expect(loadText(key)).toContain("Spending note");
  });

  it("setNotes handles quota failure honestly and keeps character A separate when switching to B", () => {
    const keyA = withMarguerite(true);
    const keyB = createSheet(STARTER_TEXT.replace("New character", "Bea"));
    const { result } = renderHook(() => useActiveSheet());

    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => loaded(result).actions.setNotes("Unsaved draft"));
    expect(loaded(result).saveState).toBe("unsaved");
    expect(loaded(result).sheet.notes).toBe("Unsaved draft");
    spy.mockRestore();

    act(() => loaded(result).actions.setNotes("Saved A"));
    expect(loaded(result).saveState).toBe("saved");
    act(() => {
      loaded(result).actions.switchTo(keyB);
    });
    expect(loaded(result).sheet.name).toBe("Bea");
    expect(loaded(result).sheet.notes).toBe("");
    expect(loadText(keyA)).toContain("Saved A");
    expect(loadText(keyB)).not.toContain("Saved A");
  });

  it("setStoryField edits Concept, Sire, Ambition, Desire only in unlocked editing and records undoable edit receipts", () => {
    const key = withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    const before = loadText(key);

    act(() => loaded(result).actions.setStoryField("sire", "Locked Ignored"));
    expect(loadText(key)).toBe(before);

    act(() => loaded(result).actions.setLocked(false));
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setStoryField("sire", "Spending Ignored"));
    expect(loaded(result).sheet.sire).toBe("Celeste Duval");

    act(() => loaded(result).actions.setSpending(false));
    act(() => loaded(result).actions.setStoryField("concept", "Dr. Vale: #2"));
    act(() => loaded(result).actions.setStoryField("sire", ""));
    expect(loaded(result).sheet.concept).toBe("Dr. Vale: #2");
    expect(loaded(result).sheet.sire).toBeNull();
    expect(receipts(loaded(result))).toHaveLength(1);
    expect(Object.keys(receipts(loaded(result))[0].changes ?? {}).sort()).toEqual(["story.concept", "story.sire"]);

    // Switching clan to Thin-blood does not record a phantom predator edit
    act(() => loaded(result).actions.setClan("Thin-blood"));
    expect(Object.keys(receipts(loaded(result))[0].changes ?? {})).not.toContain("story.predator_type");
  });

  it("setPredatorType accepts listed names or null in ordinary editing, refuses custom/locked/spending/Thin-blood, and undoes back to imported custom", () => {
    const customYaml = MARGUERITE.replace("predator_type: Siren", "predator_type: Velvet Shadow");
    const key = createSheet(customYaml);
    setActiveKey(key);
    setLocked(false);
    const { result } = renderHook(() => useActiveSheet());

    expect(loadText(key)).toContain("predator_type: Velvet Shadow");
    const beforeDisciplines = loaded(result).sheet.disciplines;
    const beforeSpecialties = loaded(result).sheet.specialties;
    const beforeHumanity = loaded(result).sheet.tracking.humanity;

    // Unknown name rejected
    act(() => loaded(result).actions.setPredatorType("Not A Listed Type"));
    expect(loaded(result).sheet.predatorType).toBe("Velvet Shadow");
    expect(receipts(loaded(result))).toEqual([]);

    // Listed name accepted without altering stats/bonuses
    act(() => loaded(result).actions.setPredatorType("Sandman"));
    expect(loaded(result).sheet.predatorType).toBe("Sandman");
    expect(loaded(result).sheet.disciplines).toEqual(beforeDisciplines);
    expect(loaded(result).sheet.specialties).toEqual(beforeSpecialties);
    expect(loaded(result).sheet.tracking.humanity).toEqual(beforeHumanity);

    // Locked and spending ignore setPredatorType
    act(() => loaded(result).actions.setLocked(true));
    act(() => loaded(result).actions.setPredatorType("Alleycat"));
    expect(loaded(result).sheet.predatorType).toBe("Sandman");

    // Undo restores imported custom predator unchanged
    act(() => loaded(result).actions.applyText(customYaml));
    // Re-run edit -> lock -> undo via undoLast
    act(() => loaded(result).actions.setLocked(false));
    act(() => loaded(result).actions.setPredatorType("Sandman"));
    act(() => loaded(result).actions.setLocked(true));
    expect(loaded(result).sheet.predatorType).toBe("Sandman");
    act(() => loaded(result).actions.setSpending(false));

    // Spending ignores setPredatorType
    act(() => loaded(result).actions.setLocked(false));
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.setPredatorType("Alleycat"));
    expect(loaded(result).sheet.predatorType).toBe("Sandman");
    act(() => loaded(result).actions.setSpending(false));

    // Clear with null works in ordinary editing
    act(() => loaded(result).actions.setPredatorType(null));
    expect(loaded(result).sheet.predatorType).toBeNull();

    // Thin-blood refuses setPredatorType
    act(() => loaded(result).actions.setClan("Thin-blood"));
    const thinBefore = loadText(key);
    act(() => loaded(result).actions.setPredatorType("Sandman"));
    expect(loadText(key)).toBe(thinBefore);
  });

  it("removeAdvantage removes entries in unlocked and spending modes, and is ignored while locked", () => {
    const key = withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    const before = loadText(key);

    act(() => loaded(result).actions.removeAdvantage("backgrounds", "Herd"));
    expect(loadText(key)).toBe(before);

    act(() => loaded(result).actions.setLocked(false));
    act(() => loaded(result).actions.removeAdvantage("backgrounds", "Herd"));
    expect(loaded(result).sheet.backgrounds.map((b) => b.name)).toEqual(["Contacts (Musicians)", "Resources"]);

    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.removeAdvantage("flaws", "Prey Exclusion (Mortals)"));
    expect(loaded(result).sheet.flaws.map((f) => f.name)).toEqual(["Enemy (Rival Singer)"]);
    expect(spent(loaded(result))).toBe(15);
  });
});

describe("specialties and convictions (1.13)", () => {
  it("locked, nothing changes", () => {
    const key = withMarguerite(true);
    const { result } = renderHook(() => useActiveSheet());
    const before = loadText(key);
    act(() => loaded(result).actions.addSpecialty("academics", "Research"));
    act(() => loaded(result).actions.removeSpecialty("performance", "Singing"));
    act(() => loaded(result).actions.addConviction("A", "T"));
    act(() => loaded(result).actions.removeConviction(0));
    expect(loadText(key)).toBe(before);
  });

  it("unlocked, they save and join the editing receipt; undo takes them back", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.addSpecialty("academics", "Research"));
    act(() => loaded(result).actions.addConviction("Never lie", "Ellie"));
    const c = loaded(result);
    expect(c.sheet.specialties.academics).toEqual(["Research"]);
    expect(c.sheet.convictions.at(-1)).toEqual({ conviction: "Never lie", touchstone: "Ellie" });
    expect(receipts(c)).toHaveLength(1);
    expect(receipts(c)[0].result).toBe("Edited while unlocked: Specialties: + Academics (Research), Convictions: + Never lie");
    act(() => loaded(result).actions.removeSpecialty("academics", "Research"));
    act(() => loaded(result).actions.removeConviction(2));
    expect(receipts(loaded(result))).toHaveLength(0);
  });

  it("spending: convictions change for free", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.addConviction("Never lie", ""));
    const c = loaded(result);
    expect(c.sheet.convictions).toHaveLength(3);
    expect(c.sheet.tracking.experience.spent).toBe(15);
    expect(receipts(c)[0].result).toBe("Spending session, nothing bought: Convictions: + Never lie");
  });

  it("a new specialty gives its extra die once locked", () => {
    withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.addSpecialty("academics", "Research"));
    act(() => loaded(result).actions.setLocked(true));
    const { text, sheet } = loaded(result);
    const line = "(academics) specialty";
    const { entry } = runCommand(parseCommand(line, sheet)!, line, { text, sheet, lastRoll: null, rng: () => 7 });
    expect(entry.parts).toEqual(["Academics 1", "Specialty (Research) +1"]);
    expect(entry.roll!.dice).toHaveLength(2);
  });
});

describe("adding advantages and flaws (1.13)", () => {
  const haven = { name: "Haven", dots: 2, note: "" };
  const enemy = { name: "Stalker", dots: 1, note: "" };
  function start({ locked = false, spending = false } = {}) {
    const key = createSheet(MARGUERITE.replace("earned: 15, spent: 15", "earned: 24, spent: 15"));
    setActiveKey(key);
    setLocked(locked);
    const { result, unmount } = renderHook(() => useActiveSheet());
    const c = () => loaded(result);
    if (spending) act(() => c().actions.setSpending(true));
    return { key, c, unmount, spent: () => c().sheet.tracking.experience.spent };
  }

  it("locked, nothing changes", () => {
    const { key, c } = start({ locked: true });
    const before = loadText(key);
    act(() => c().actions.addAdvantage("backgrounds", haven));
    expect(loadText(key)).toBe(before);
  });

  it("ordinary editing: free", () => {
    const { key, c, spent } = start();
    act(() => c().actions.addAdvantage("backgrounds", haven));
    expect(loadText(key)).toContain("  Haven: 2\n");
    expect(spent()).toBe(15);
    expect(receipts(c())[0].result).toBe("Edited while unlocked: Backgrounds: + Haven");
  });

  it("spending: 3 per dot in the same change, marked from play, and one undo takes both back", () => {
    const { key, c, spent } = start({ spending: true });
    const before = loadText(key)!;
    act(() => c().actions.addAdvantage("backgrounds", { ...haven, note: "Loft" }));
    expect(loadText(key)).toContain("  Haven: { dots: 2, from: play, note: Loft }\n");
    expect(spent()).toBe(21);
    expect(receipts(c())).toHaveLength(1);
    expect(receipts(c())[0].result).toBe("Haven 0 → 2 (6 XP). 6 spent");
    expect(undoLast(loadText(key)!)).toMatchObject({ ok: true, text: before });
  });

  it("removing what the session added refunds it; removing an older one doesn't, and adding it back higher costs the difference", () => {
    const { c, spent } = start({ spending: true });
    act(() => c().actions.addAdvantage("backgrounds", haven));
    act(() => c().actions.removeAdvantage("backgrounds", "Haven"));
    expect(spent()).toBe(15);
    act(() => c().actions.removeAdvantage("backgrounds", "Resources"));
    expect(spent()).toBe(15);
    act(() => c().actions.addAdvantage("backgrounds", { name: "Resources", dots: 3, note: "" }));
    expect(spent()).toBe(18);
  });

  it("a flaw is free, and the receipt names each thing once", () => {
    const { c, spent } = start({ spending: true });
    act(() => c().actions.addAdvantage("flaws", enemy));
    expect(spent()).toBe(15);
    expect(receipts(c())[0].result).toBe("Flaw: Stalker 0 → 1 (0 XP). 0 spent");
    act(() => c().actions.addAdvantage("backgrounds", haven));
    act(() => c().actions.removeAdvantage("backgrounds", "Herd"));
    expect(receipts(c())[0].result).toBe("Haven 0 → 2 (6 XP), Flaw: Stalker 0 → 1 (0 XP). 6 spent. Backgrounds: − Herd");
  });

  it("a reload in the middle of the session keeps the price", () => {
    const { c, unmount } = start({ spending: true });
    act(() => c().actions.addAdvantage("backgrounds", haven));
    unmount();
    const { result } = renderHook(() => useActiveSheet());
    expect(loaded(result).spending!.startSpent).toBe(15);
    act(() => loaded(result).actions.addAdvantage("merits", { name: "Bond Resistance", dots: 1, note: "" }));
    expect(loaded(result).sheet.tracking.experience.spent).toBe(24);
  });

  it("a name that's there is refused, with words that say so", () => {
    const { key, c } = start();
    const before = loadText(key);
    act(() => c().actions.addAdvantage("backgrounds", { ...haven, name: "herd" }));
    expect(loadText(key)).toBe(before);
    expect(c().editError).not.toBeNull();
  });
});

describe("useActiveSheet: the predator type's specialty note (2.0)", () => {
  const note = (r: { current: ActiveSheet | null }) => loaded(r).warnings.find((w) => w.code === "predator-specialty")?.message;
  it("comes and goes with the specialty and the type, and undo takes the change back", () => {
    const key = withMarguerite();
    const { result } = renderHook(() => useActiveSheet());
    expect(note(result)).toBeUndefined();
    act(() => loaded(result).actions.removeSpecialty("persuasion", "Seduction"));
    expect(note(result)).toBe("Siren gives a specialty: Persuasion (Seduction) or Subterfuge (Seduction); neither is on this sheet");
    act(() => loaded(result).actions.setPredatorType("Sandman"));
    expect(note(result)).toMatch(/^Sandman gives a specialty: /);
    act(() => loaded(result).actions.setLocked(true));
    const back = undoLast(loadText(key)!);
    const r = readSheet(back.ok ? back.text : "");
    expect(r.ok && r.warnings.map((w) => w.code)).toEqual(["out-of-clan"]);
  });
});

describe("useActiveSheet: a new character is a Thin-blood (2.0)", () => {
  const fresh = (text: string = STARTER_TEXT) => {
    const key = createSheet(text);
    setActiveKey(key);
    setLocked(false);
    const { result } = renderHook(() => useActiveSheet());
    const c = () => loaded(result);
    return { key, c, now: () => [c().sheet.clan.key, c().sheet.bloodPotency] };
  };
  /** The character after `undo`, opened again unlocked. */
  const undone = (key: string) => {
    const back = undoLast(loadText(key)!);
    if (!back.ok) throw new Error(back.message);
    return back.text;
  };

  it("a first visit opens one, locked, with no notes", () => {
    const c = loaded(renderHook(() => useActiveSheet()).result);
    expect([c.sheet.name, c.sheet.clan.kind, c.sheet.bloodPotency, c.locked, c.warnings]).toEqual(["New character", "thin-blood", 0, true, []]);
  });

  it("a clan brings Blood Potency 1 and a predator type; undo goes back, and the next clan brings 1 again", () => {
    const { key, c, now } = fresh();
    act(() => c().actions.setClan("Brujah"));
    expect(now()).toEqual(["brujah", 1]);
    act(() => c().actions.setPredatorType("Siren"));
    expect(c().sheet.predatorType).toBe("Siren");
    act(() => c().actions.setLocked(true));
    const back = undone(key);
    const r = readSheet(back);
    expect(r.ok && [r.sheet.clan.kind, r.sheet.bloodPotency, r.sheet.predatorType]).toEqual(["thin-blood", 0, null]);
    const again = fresh(back);
    act(() => again.c().actions.setClan("Toreador"));
    expect(again.now()).toEqual(["toreador", 1]);
  });

  it("a 14th generation Thin-blood stays at 0, which that generation requires", () => {
    const { c, now } = fresh();
    act(() => c().actions.setGeneration(14));
    act(() => c().actions.setClan("Brujah"));
    expect(now()).toEqual(["brujah", 0]);
  });

  it("only leaving Thin-blood sets it: a Brujah written at 0 keeps 0", () => {
    const { c, now } = fresh(STARTER_TEXT.replace(/^clan: .*$/m, "clan: Brujah\nblood_potency: 0"));
    act(() => c().actions.setClan("Toreador"));
    expect(now()).toEqual(["toreador", 0]);
  });
});

describe("generation and Blood Potency limits (1.14)", () => {
  /** Marguerite is 12th generation with Blood Potency 1. */
  function start(from: { gen?: string; bp?: string; clan?: string; locked?: boolean; spending?: boolean } = {}) {
    let text = MARGUERITE.replace("generation: 12", `generation:${from.gen === undefined ? " 12" : from.gen && ` ${from.gen}`}`);
    text = text.replace("blood_potency: 1", `blood_potency: ${from.bp ?? "1"}`).replace("clan: Toreador", `clan: ${from.clan ?? "Toreador"}`);
    const key = createSheet(text.replace(/earned: \d+/, "earned: 200"));
    setActiveKey(key);
    setLocked(from.locked ?? false);
    const hook = renderHook(() => useActiveSheet());
    const c = () => loaded(hook.result);
    if (from.spending) act(() => c().actions.setSpending(true));
    const now = () => [c().sheet.generation, c().sheet.bloodPotency];
    return { key, c, now, unmount: hook.unmount };
  }

  it("a new generation moves Blood Potency into range in the same change, and one undo takes both back", () => {
    const { key, c, now } = start({ bp: "3" });
    const before = loadText(key)!;
    act(() => c().actions.setGeneration(14));
    expect(now()).toEqual([14, 0]);
    expect(receipts(c())).toHaveLength(1);
    expect(receipts(c())[0].result).toBe("Edited while unlocked: Generation 12 → 14, Blood Potency 3 → 0");
    expect(undoLast(loadText(key)!)).toMatchObject({ ok: true, text: before });
  });

  it("a first generation can be undone and redone, a reload in between", () => {
    const { key, c, now, unmount } = start({ gen: "" });
    act(() => c().actions.setGeneration(8));
    expect(now()).toEqual([8, 2]);
    expect(receipts(c())[0].changes).toEqual({ generation: ["not set", 8], blood_potency: [1, 2] });
    unmount();
    const again = loaded(renderHook(() => useActiveSheet()).result);
    expect([again.sheet.generation, again.sheet.bloodPotency]).toEqual([8, 2]);
    const back = undoLast(loadText(key)!);
    if (!back.ok) throw new Error(back.message);
    const old = readSheet(back.text);
    expect(old.ok && [old.sheet.generation, old.sheet.bloodPotency]).toEqual([null, 1]);
    const redone = redoReceipt(back.text, back.undone);
    if (!redone.ok) throw new Error(redone.message);
    const r = readSheet(redone.text);
    expect(r.ok && [r.sheet.generation, r.sheet.bloodPotency]).toEqual([8, 2]);
  });

  it("back to not set leaves Blood Potency alone", () => {
    const { c, now } = start({ bp: "3" });
    act(() => c().actions.setGeneration(null));
    expect(now()).toEqual([null, 3]);
  });

  it.each([
    ["8", 2, null, 2],
    ["4", 5, 13, 3],
    ["13", 1, 9, 2],
    ["8", 2, 10, 2],
  ])("a blank Blood Potency line, generation %s (shows %i) to %s: %i, the nearest allowed to what was shown", (gen, shown, to, result) => {
    const { key, c, now } = start({ gen, bp: "" });
    expect(now()).toEqual([Number(gen), shown]);
    act(() => c().actions.setGeneration(to));
    expect(now()).toEqual([to, result]);
    const back = undoLast(loadText(key)!);
    const old = back.ok && readSheet(back.text);
    expect(old && old.ok && [old.sheet.generation, old.sheet.bloodPotency]).toEqual([Number(gen), shown]);
  });

  it.each([["locked", { locked: true }], ["spending", { spending: true }]])("%s: the generation stays", (_, how) => {
    const { c, now } = start(how);
    act(() => c().actions.setGeneration(8));
    expect(now()).toEqual([12, 1]);
  });

  it("only real generations, and 14th to 16th for a thin-blood", () => {
    const a = start();
    for (const g of [3, 17, 9.5]) act(() => a.c().actions.setGeneration(g));
    expect(a.now()).toEqual([12, 1]);
    localStorage.clear();
    const b = start({ clan: "Thin-blood", gen: "14", bp: "0" });
    act(() => b.c().actions.setGeneration(13));
    expect(b.now()).toEqual([14, 0]);
    act(() => b.c().actions.setGeneration(15));
    expect(b.now()).toEqual([15, 0]);
  });

  it.each([
    ["10", "4", 5, 4], ["10", "1", 0, 1], ["", "10", 11, 10],
    // Outside the limits, only toward them.
    ["13", "5", 6, 5], ["13", "5", 4, 4], ["8", "1", 0, 1], ["8", "1", 2, 2],
  ])("generation %s, Blood Potency %s: set to %i gives %i", (gen, bp, to, result) => {
    const { c, now } = start({ gen, bp });
    act(() => c().actions.setBloodPotency(to));
    expect(now()[1]).toBe(result);
  });

  it("a thin-blood's Blood Potency only goes down", () => {
    const { c, now } = start({ clan: "Thin-blood", gen: "15", bp: "2" });
    act(() => c().actions.setBloodPotency(3));
    expect(now()[1]).toBe(2);
    act(() => c().actions.setBloodPotency(1));
    expect(now()[1]).toBe(1);
  });

  it("becoming a thin-blood sets Blood Potency to 0 in the same change; leaving sets it to 1 (2.0)", () => {
    const { key, c, now } = start({ bp: "3" });
    const before = loadText(key)!;
    act(() => c().actions.setClan("Thin-blood"));
    expect(now()).toEqual([12, 0]);
    expect(receipts(c())).toHaveLength(1);
    expect(undoLast(loadText(key)!)).toMatchObject({ ok: true, text: before });
    act(() => c().actions.setClan("Brujah"));
    expect(now()).toEqual([12, 1]);
  });

  it("spending: charged up to the limit and no further", () => {
    const { c, now } = start({ gen: "10", bp: "3", spending: true });
    const spent = () => c().sheet.tracking.experience.spent;
    act(() => c().actions.setBloodPotency(4));
    expect([now()[1], spent()]).toEqual([4, 15 + 40]);
    act(() => c().actions.setBloodPotency(5));
    expect([now()[1], spent()]).toEqual([4, 15 + 40]);
  });
});

describe("changing an advantage or flaw (1.14)", () => {
  // Marguerite: Resources 2, Herd 1 (from predator), Enemy (Rival Singer) 1; 15 of 60 XP spent.
  function start({ locked = false, spending = false, clan = "Toreador" } = {}) {
    const key = createSheet(MARGUERITE.replace("earned: 15, spent: 15", "earned: 60, spent: 15").replace("clan: Toreador", `clan: ${clan}`));
    setActiveKey(key);
    setLocked(locked);
    const { result } = renderHook(() => useActiveSheet());
    const c = () => loaded(result);
    if (spending) act(() => c().actions.setSpending(true));
    const change = (...args: Parameters<ActiveSheet["actions"]["editAdvantage"]>) => {
      let ok = false;
      act(() => void (ok = c().actions.editAdvantage(...args)));
      return ok;
    };
    return { key, c, change, spent: () => c().sheet.tracking.experience.spent, result: () => receipts(c()).at(-1)?.result };
  }

  it("locked: false, and nothing changes", () => {
    const { key, change } = start({ locked: true });
    const before = loadText(key);
    expect(change("backgrounds", "Resources", { dots: 3 })).toBe(false);
    expect(loadText(key)).toBe(before);
  });

  it("editing: dots and names are free, and one undo takes both back", () => {
    const { key, c, change, spent, result } = start();
    const before = loadText(key)!;
    expect(change("backgrounds", "Resources", { dots: 6 })).toBe(true);
    expect(change("backgrounds", "Resources", { name: "Old Money" })).toBe(true);
    expect(c().sheet.backgrounds.find((b) => b.name === "Old Money")?.dots).toBe(6);
    expect(spent()).toBe(15);
    expect(result()).toBe("Edited while unlocked: Backgrounds: + Old Money, − Resources");
    expect(undoLast(loadText(key)!)).toMatchObject({ ok: true, text: before });
  });

  it("a taken name is refused and says so", () => {
    const { key, c, change } = start();
    const before = loadText(key);
    expect(change("backgrounds", "Resources", { name: "herd" })).toBe(false);
    expect(loadText(key)).toBe(before);
    expect(c().editError).not.toBeNull();
  });

  it("spending: raising charges and keeps where it came from; one undo takes dots and experience back", () => {
    const { key, c, change, spent, result } = start({ spending: true });
    const before = loadText(key)!;
    expect(change("backgrounds", "Herd", { dots: 3 })).toBe(true);
    expect(c().sheet.backgrounds.find((b) => b.name === "Herd")).toMatchObject({ dots: 3, from: "predator" });
    expect(spent()).toBe(21);
    expect(result()).toBe("Herd 1 → 3 (6 XP). 6 spent");
    expect(undoLast(loadText(key)!)).toMatchObject({ ok: true, text: before });
  });

  it("spending: lowering gives back only what this session paid", () => {
    const { change, spent, result } = start({ spending: true });
    change("backgrounds", "Resources", { dots: 4 });
    change("backgrounds", "Resources", { dots: 3 });
    expect(spent()).toBe(18);
    change("backgrounds", "Resources", { dots: 1 });
    expect(spent()).toBe(15);
    expect(result()).toBe("Spending session, nothing bought: Backgrounds: Resources 2 → 1");
    change("merits", "Beautiful", { dots: 3 });
    expect(result()).toBe("Beautiful 2 → 3 (3 XP). 3 spent. Backgrounds: Resources 2 → 1");
  });

  it("spending: a flaw is free, and a name can't change", () => {
    const { key, change, spent } = start({ spending: true });
    change("flaws", "Enemy (Rival Singer)", { dots: 3 });
    expect(spent()).toBe(15);
    const before = loadText(key);
    expect(change("backgrounds", "Resources", { name: "Old Money", dots: 5 })).toBe(false);
    expect(loadText(key)).toBe(before);
  });

  it("a short name bought beside a longer one is still told apart", () => {
    const { c, change, result } = start({ spending: true });
    act(() => void c().actions.addAdvantage("merits", { name: "Beautiful Voice", dots: 1, note: "" }));
    act(() => void c().actions.addAdvantage("loresheets", { name: "Beautiful", dots: 1, note: "" }));
    change("merits", "Beautiful", { dots: 1 });
    expect(result()).toBe("Beautiful Voice 0 → 1 (3 XP). 3 spent. Merits: Beautiful 2 → 1, Loresheets: + Beautiful");
  });

  it.each([
    ["Thin-blood", false, "thin_blood"],
    ["Toreador", false, null],
    ["Thin-blood", true, "play"],
  ])("a thin-blood merit, %s, spending %s: from %s", (clan, spending, from) => {
    const { c } = start({ clan, spending });
    act(() => void c().actions.addAdvantage("merits", { name: "Day Drinker", dots: 1, note: "", thinBlood: true }));
    expect(c().sheet.merits.at(-1)).toEqual({ name: "Day Drinker", dots: 1, from, note: null });
  });
});

describe("specialty limits and prices in the store (1.14)", () => {
  // Marguerite: Academics 1, Stealth 2, Craft 0, Performance 3 with Singing; 15 XP spent.
  function start({ locked = false, spending = false } = {}, text = MARGUERITE) {
    const key = createSheet(text.replace("earned: 15, spent: 15", "earned: 60, spent: 15"));
    setActiveKey(key);
    setLocked(locked);
    const { result } = renderHook(() => useActiveSheet());
    const c = () => loaded(result);
    if (spending) act(() => c().actions.setSpending(true));
    const add = (skill: string, name: string) => {
      let ok = false;
      act(() => void (ok = c().actions.addSpecialty(skill, name)));
      return ok;
    };
    const remove = (skill: string, name: string) => act(() => c().actions.removeSpecialty(skill, name));
    return { key, c, add, remove, spent: () => c().sheet.tracking.experience.spent, result: () => receipts(c()).at(-1)?.result };
  }

  it("one per dot, and none without a dot", () => {
    const { key, add } = start();
    expect(add("stealth", "Crowds")).toBe(true);
    expect(add("stealth", "Woods")).toBe(true);
    const before = loadText(key);
    expect(add("stealth", "Shadows")).toBe(false);
    expect(add("science", "Physics")).toBe(false);
    expect(loadText(key)).toBe(before);
  });

  it("Craft takes 5 without a dot", () => {
    const { c, add } = start();
    expect(["A", "B", "C", "D", "E", "F"].map((n) => add("Craft", n))).toEqual([true, true, true, true, true, false]);
    expect(c().sheet.specialties.craft).toHaveLength(5);
  });

  it("lowering a skill keeps both with a note; removing still works", () => {
    const { c, add, remove } = start();
    add("stealth", "Crowds");
    add("stealth", "Woods");
    act(() => c().actions.setTrait("skills", "stealth", 1));
    expect(c().sheet.specialties.stealth).toEqual(["Crowds", "Woods"]);
    expect(c().warnings.map((w) => w.message)).toContain("Stealth has 2 specialties but holds 1; kept as written");
    remove("stealth", "Crowds");
    expect(c().sheet.specialties.stealth).toEqual(["Woods"]);
    expect(c().warnings.map((w) => w.code)).not.toContain("too-many-specialties");
  });

  it("spending: charged in the same change, named once, and one undo takes both back", () => {
    const { key, add, spent, result } = start({ spending: true });
    const before = loadText(key)!;
    add("stealth", "Crowds");
    expect(spent()).toBe(18);
    expect(result()).toBe("Specialty: Stealth (Crowds) (3 XP). 3 spent");
    expect(undoLast(loadText(key)!)).toMatchObject({ ok: true, text: before });
  });

  it("spending: the first Academics one is free; removing gives back only what this session paid", () => {
    const { add, remove, spent, result } = start({ spending: true });
    add("academics", "Poetry");
    expect(spent()).toBe(15);
    expect(result()).toBe("Specialty: Academics (Poetry) (free first one) (0 XP). 0 spent");
    add("stealth", "Crowds");
    remove("stealth", "Crowds");
    expect(spent()).toBe(15);
    remove("performance", "Singing");
    expect(spent()).toBe(15);
    expect(result()).toBe("Specialty: Academics (Poetry) (free first one) (0 XP). 0 spent. Specialties: − Performance (Singing)");
    add("performance", "Dance");
    expect(spent()).toBe(18);
  });

  it("locked: nothing changes", () => {
    const { key, add, remove } = start({ locked: true });
    const before = loadText(key);
    expect(add("stealth", "Crowds")).toBe(false);
    remove("performance", "Singing");
    expect(loadText(key)).toBe(before);
  });
});
