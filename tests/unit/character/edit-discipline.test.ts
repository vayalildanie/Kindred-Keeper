import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { dropWithDot, sessionPicks } from "@/lib/character/session-picks";
import { useActiveSheet, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { blankSheetText } from "@/lib/sheet/blank";
import { undoLast } from "@/lib/sheet/changes";
import { readLists } from "@/lib/sheet/disciplines-section";
import { createSheet, loadText, setActiveKey, setLocked } from "@/lib/storage/sheets";

function loaded(result: { current: ActiveSheet | null }): ActiveSheet {
  expect(result.current).not.toBeNull();
  return result.current as ActiveSheet;
}

/** A Tremere with no Disciplines yet, stored and active. */
function start(locked: boolean) {
  const key = createSheet(blankSheetText("Ana", "Tremere"));
  setActiveKey(key);
  setLocked(locked);
  return key;
}

const names = (c: ActiveSheet, path: string) => readLists(c.text)[path].map((e) => e.name);
const dots = (c: ActiveSheet, key: string) => c.sheet.disciplines.find((d) => d.key === key)!.dots;

beforeEach(() => localStorage.clear());

describe("editDiscipline", () => {
  it("unlocked: adding a power writes it and records an edit receipt with the list change", () => {
    start(false);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.editDiscipline("dominate", { dots: 1, add: [{ list: "powers", names: ["Cloud Memory"] }] }));
    const c = loaded(result);
    expect(names(c, "dominate.powers")).toEqual(["Cloud Memory"]);
    expect(readLists(c.text)["dominate.powers"]).toEqual([{ name: "Cloud Memory", level: 1 }]);
    const last = c.sheet.receipts.at(-1)!;
    expect(last).toMatchObject({ kind: "edit", open: true });
    expect(last.changes?.["disciplines.dominate.powers"]).toEqual([[], [{ name: "Cloud Memory", level: 1 }]]);
    expect(last.changes?.["disciplines.dominate.dots"]).toEqual([0, 1]);
  });

  it("locked: editDiscipline does nothing", () => {
    const key = start(true);
    const before = loadText(key);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.editDiscipline("dominate", { add: [{ list: "powers", names: ["Cloud Memory"] }] }));
    expect(loadText(key)).toBe(before);
  });

  it("removing a power takes it off the list", () => {
    start(false);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.editDiscipline("dominate", { dots: 2, add: [{ list: "powers", names: ["Cloud Memory", "Mesmerize"] }] }));
    act(() => loaded(result).actions.editDiscipline("dominate", { remove: [{ list: "powers", names: ["Cloud Memory"] }] }));
    expect(names(loaded(result), "dominate.powers")).toEqual(["Mesmerize"]);
  });

  it("spending: a Blood Sorcery dot and its ritual cost the dot only; a second ritual costs 3", () => {
    start(false);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.editDiscipline("blood_sorcery", { dots: 1, add: [{ list: "powers", names: ["Corrosive Vitae"] }, { list: "rituals", names: ["Wake with Evening's Freshness"] }] }));
    expect(loaded(result).sheet.tracking.experience.spent).toBe(5);
    act(() => loaded(result).actions.editDiscipline("blood_sorcery", { add: [{ list: "rituals", names: ["Blood Walk"] }] }));
    expect(loaded(result).sheet.tracking.experience.spent).toBe(5 + 3);
  });

  it("spending: the session receipt's line names the powers picked as well as what was bought", () => {
    start(false);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.setSpending(true));
    act(() => loaded(result).actions.editDiscipline("dominate", { dots: 1, add: [{ list: "powers", names: ["Cloud Memory"] }] }));
    expect(loaded(result).sheet.receipts.at(-1)!.result).toBe("Dominate 0 → 1 (5 XP). 5 spent. Dominate powers: + Cloud Memory");
  });

  it("an amalgam power is written with requires", () => {
    start(false);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.editDiscipline("fortitude", { dots: 2, add: [{ list: "powers", names: ["Enduring Beasts"] }] }));
    expect(readLists(loaded(result).text)["fortitude.powers"]).toEqual([{ name: "Enduring Beasts", level: 2, requires: "Animalism 1" }]);
  });

  it("a reload mid-session keeps both picks, and one undo after Lock takes back picks, dots and experience", () => {
    start(false);
    const first = renderHook(() => useActiveSheet());
    act(() => loaded(first.result).actions.setSpending(true));
    act(() => loaded(first.result).actions.editDiscipline("dominate", { dots: 1, add: [{ list: "powers", names: ["Cloud Memory"] }] }));
    act(() => loaded(first.result).actions.editDiscipline("dominate", { dots: 2, add: [{ list: "powers", names: ["Mesmerize"] }] }));
    const spent = loaded(first.result).sheet.tracking.experience.spent;
    expect(spent).toBe(5 + 10);
    first.unmount();

    const again = renderHook(() => useActiveSheet());
    const c = loaded(again.result);
    expect(c.spending).not.toBeNull();
    expect(names(c, "dominate.powers")).toEqual(["Cloud Memory", "Mesmerize"]);
    act(() => loaded(again.result).actions.editDiscipline("dominate", { dots: 3, add: [{ list: "powers", names: ["Forgetful Mind"] }] }));
    expect(loaded(again.result).sheet.tracking.experience.spent).toBe(5 + 10 + 15);
    act(() => loaded(again.result).actions.setLocked(true));
    const locked = loaded(again.result);
    expect(locked.sheet.receipts.filter((r) => r.kind === "spend")).toHaveLength(1);
    const u = undoLast(locked.text);
    expect(u.ok).toBe(true);
    if (!u.ok) return;
    act(() => loaded(again.result).actions.applyText(u.text));
    const back = loaded(again.result);
    expect(names(back, "dominate.powers")).toEqual([]);
    expect(dots(back, "dominate")).toBe(0);
    expect(back.sheet.tracking.experience.spent).toBe(0);
  });

  it("sessionPicks lists this session's additions only; dropWithDot names the newest highest-level pick", () => {
    const key = createSheet(blankSheetText("Ana", "Tremere").replace("  dominate:\n    dots: 0", "  dominate:\n    dots: 1\n    powers:\n      - name: Cloud Memory\n        level: 1"));
    setActiveKey(key);
    setLocked(false);
    const { result } = renderHook(() => useActiveSheet());
    act(() => loaded(result).actions.editDiscipline("dominate", { dots: 3, add: [{ list: "powers", names: ["Compel", "Mesmerize"] }] }));
    const c = loaded(result);
    expect(sessionPicks(c, "dominate", "powers").map((e) => e.name).sort()).toEqual(["Compel", "Mesmerize"]);
    expect(dropWithDot(c, "dominate")).toEqual({ powers: ["Mesmerize"], rites: [] });
    expect(dropWithDot(c, "auspex")).toBeNull();
    expect(dots(c, "dominate")).toBe(3);
  });
});
