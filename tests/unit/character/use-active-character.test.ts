import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useActiveCharacter, type ActiveCharacter } from "@/lib/character/use-active-character";
import { blankDocument, healthTrack, willpowerTrack } from "@/lib/progeny/document";
import type { Box } from "@/lib/rules/ratings";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";
import { createCharacter, getActiveId, listCharacters, loadDocument, setActiveId } from "@/lib/storage/characters";

function stored(id: string): ProgenyDocument {
  const raw = localStorage.getItem(`kk.doc.${id}`);
  expect(raw, `kk.doc.${id}`).not.toBeNull();
  return JSON.parse(raw as string) as ProgenyDocument;
}

function failWrites() {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });
}

function loaded(result: { current: ActiveCharacter | null }): ActiveCharacter {
  expect(result.current).not.toBeNull();
  return result.current as ActiveCharacter;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("useActiveCharacter: loading", () => {
  it("creates and activates a blank character when there are none", () => {
    const { result } = renderHook(() => useActiveCharacter());
    const c = loaded(result);
    expect(c.id).toEqual(expect.any(String));
    expect(listCharacters()).toEqual([{ id: c.id, name: "", readable: true }]);
    expect(getActiveId()).toBe(c.id);
    expect(c.doc).toEqual(blankDocument());
    expect(c.saveState).toBe("saved");
    expect(c.locked).toBe(false);
  });

  it("opens the active character", () => {
    createCharacter({ ...blankDocument(), name: "First" });
    const b = createCharacter({ ...blankDocument(), name: "Second" });
    setActiveId(b);
    const { result } = renderHook(() => useActiveCharacter());
    expect(loaded(result).id).toBe(b);
    expect(loaded(result).doc.name).toBe("Second");
  });

  it("falls back to the first readable character when the active one is unreadable", () => {
    const bad = createCharacter({ ...blankDocument(), name: "Bad" });
    const good = createCharacter({ ...blankDocument(), name: "Good" });
    localStorage.setItem(`kk.doc.${bad}`, "{not json");
    setActiveId(bad);
    const { result } = renderHook(() => useActiveCharacter());
    expect(loaded(result).id).toBe(good);
    expect(getActiveId()).toBe(good);
    expect(listCharacters()).toHaveLength(2);
  });

  it("reads the Play/Edit lock from storage", () => {
    localStorage.setItem("kk.locked", "1");
    const { result } = renderHook(() => useActiveCharacter());
    expect(loaded(result).locked).toBe(true);
  });

  it("keeps a blank character in memory when storage cannot create one (R-D15)", () => {
    failWrites();
    const { result } = renderHook(() => useActiveCharacter());
    const c = loaded(result);
    expect(c.id).toBeNull();
    expect(c.doc).toEqual(blankDocument());
    expect(c.saveState).toBe("unsaved");
    act(() => c.actions.setAttribute("strength", 3));
    expect(loaded(result).doc.attributes?.strength).toBe(3);
    expect(loaded(result).saveState).toBe("unsaved");
  });
});

describe("useActiveCharacter: actions save the document", () => {
  it('setAttribute("strength", 3) writes kk.doc.<id>', () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setAttribute("strength", 3));
    const { id, doc } = loaded(result);
    expect(doc.attributes?.strength).toBe(3);
    expect(stored(id as string).attributes?.strength).toBe(3);
  });

  it("setSkill writes the skill by its stored id (R-D14)", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setSkill("animal ken", 2));
    expect(stored(loaded(result).id as string).skills?.["animal ken"]).toBe(2);
  });

  it("setHunger writes ephemeral.hunger", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setHunger(4));
    expect(loaded(result).doc.ephemeral?.hunger).toBe(4);
    expect(stored(loaded(result).id as string).ephemeral?.hunger).toBe(4);
  });

  it("setHealth and setWillpower store damage counts, normalised (R12)", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setHealth(["", "superficial", "aggravated", ""]));
    act(() => loaded(result).actions.setWillpower(["", "superficial"]));
    const { id, doc } = loaded(result);
    expect(healthTrack(doc)).toEqual(["aggravated", "superficial", "", ""]);
    expect(willpowerTrack(doc)).toEqual(["superficial", ""]);
    expect(stored(id as string).ephemeral).toMatchObject({
      superficialDamage: 1,
      aggravatedDamage: 1,
      superficialWillpowerDamage: 1,
      aggravatedWillpowerDamage: 0,
    });
  });

  it("health grows with Stamina, keeping marks", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setHealth(["aggravated", "superficial", "", ""]));
    act(() => loaded(result).actions.setAttribute("stamina", 3));
    expect(healthTrack(loaded(result).doc)).toEqual(["aggravated", "superficial", "", "", "", ""]);
  });

  it("lowering Stamina clamps health damage so the saved character still loads", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setAttribute("stamina", 3));
    act(() => loaded(result).actions.setHealth(Array(6).fill("superficial") as Box[]));
    act(() => loaded(result).actions.setAttribute("stamina", 1));
    const reloaded = loadDocument(loaded(result).id as string);
    expect(reloaded).not.toBeNull();
    const e = reloaded?.ephemeral;
    expect((e?.superficialDamage ?? 0) + (e?.aggravatedDamage ?? 0)).toBeLessThanOrEqual(4);
    expect(healthTrack(loaded(result).doc)).toEqual(Array(4).fill("superficial"));
  });

  it("lowering Composure or Resolve clamps willpower damage, aggravated first", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setAttribute("composure", 3));
    act(() => loaded(result).actions.setAttribute("resolve", 3));
    act(() => loaded(result).actions.setWillpower(["aggravated", "aggravated", "superficial", "superficial", "superficial", ""]));
    act(() => loaded(result).actions.setAttribute("resolve", 1));
    const reloaded = loadDocument(loaded(result).id as string);
    expect(reloaded).not.toBeNull();
    expect(reloaded?.ephemeral).toMatchObject({ aggravatedWillpowerDamage: 2, superficialWillpowerDamage: 2 });
  });

  it("setLocked persists kk.locked", () => {
    const { result } = renderHook(() => useActiveCharacter());
    act(() => loaded(result).actions.setLocked(true));
    expect(loaded(result).locked).toBe(true);
    expect(localStorage.getItem("kk.locked")).toBe("1");
  });

  it("a failed save marks the character unsaved but keeps the edit; a later save recovers", () => {
    const { result } = renderHook(() => useActiveCharacter());
    const id = loaded(result).id as string;
    failWrites();
    act(() => loaded(result).actions.setAttribute("strength", 4));
    expect(loaded(result).saveState).toBe("unsaved");
    expect(loaded(result).doc.attributes?.strength).toBe(4);
    expect(stored(id).attributes?.strength).toBe(1);
    vi.restoreAllMocks();
    act(() => loaded(result).actions.setAttribute("strength", 5));
    expect(loaded(result).saveState).toBe("saved");
    expect(stored(id).attributes?.strength).toBe(5);
  });
});

describe("useActiveCharacter: switching characters", () => {
  it("switchTo makes another saved character active and edits go to it", () => {
    const { result } = renderHook(() => useActiveCharacter());
    const first = loaded(result).id as string;
    const other = createCharacter({ ...blankDocument(), name: "Other" });
    let ok = false;
    act(() => {
      ok = loaded(result).actions.switchTo(other);
    });
    expect(ok).toBe(true);
    expect(loaded(result).id).toBe(other);
    expect(loaded(result).doc.name).toBe("Other");
    expect(loaded(result).saveState).toBe("saved");
    expect(getActiveId()).toBe(other);
    act(() => loaded(result).actions.setAttribute("strength", 3));
    expect(stored(other).attributes?.strength).toBe(3);
    expect(stored(first).attributes?.strength).toBe(1);
  });

  it("switchTo refuses an unreadable character and keeps the current one", () => {
    const { result } = renderHook(() => useActiveCharacter());
    const first = loaded(result).id as string;
    const bad = createCharacter({ ...blankDocument(), name: "Bad" });
    localStorage.setItem(`kk.doc.${bad}`, "{not json");
    let ok = true;
    act(() => {
      ok = loaded(result).actions.switchTo(bad);
    });
    expect(ok).toBe(false);
    expect(loaded(result).id).toBe(first);
    expect(getActiveId()).toBe(first);
  });

  it("reload re-reads storage after the active character is removed", () => {
    const keep = createCharacter({ ...blankDocument(), name: "Keep" });
    const gone = createCharacter({ ...blankDocument(), name: "Gone" });
    setActiveId(gone);
    const { result } = renderHook(() => useActiveCharacter());
    expect(loaded(result).id).toBe(gone);
    localStorage.removeItem(`kk.doc.${gone}`);
    localStorage.setItem("kk.characters", JSON.stringify([{ id: keep, name: "Keep" }]));
    localStorage.removeItem("kk.active");
    act(() => loaded(result).actions.reload());
    expect(loaded(result).id).toBe(keep);
    expect(loaded(result).doc.name).toBe("Keep");
    expect(getActiveId()).toBe(keep);
  });
});
