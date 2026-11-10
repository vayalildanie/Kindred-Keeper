import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { blankCharacter } from "@/lib/character/blank";
import type { Box } from "@/lib/rules/ratings";
import { useCharacter } from "@/lib/character/use-character";

describe("blankCharacter", () => {
  it("starts with sized tracks and base values", () => {
    const c = blankCharacter();
    expect(c.health).toHaveLength(4);
    expect(c.willpower).toHaveLength(2);
    expect(c.hunger).toBe(1);
    expect(c.humanity).toBe(7);
    expect(c.attributes.Strength).toBe(1);
    expect(c.skills.Occult).toEqual({ value: 0, specialty: "" });
    expect(Object.keys(c.skills)).toHaveLength(27);
    expect(c.locked).toBe(false);
  });
});

describe("useCharacter", () => {
  it("resizes health when Stamina changes, keeping marks", () => {
    const { result } = renderHook(() => useCharacter());
    act(() => result.current.setHealth(["aggravated", "superficial", "", ""]));
    act(() => result.current.setAttribute("Stamina", 3));
    expect(result.current.character.health).toEqual(["aggravated", "superficial", "", "", "", ""]);
  });

  it("resizes willpower with Composure and Resolve", () => {
    const { result } = renderHook(() => useCharacter());
    act(() => result.current.setAttribute("Composure", 3));
    act(() => result.current.setAttribute("Resolve", 2));
    expect(result.current.character.willpower).toHaveLength(5);
  });

  it("sets skills, hunger and lock", () => {
    const { result } = renderHook(() => useCharacter());
    act(() => result.current.setSkill("Brawl", 2));
    act(() => result.current.setHunger(4));
    act(() => result.current.setLocked(true));
    expect(result.current.character.skills.Brawl.value).toBe(2);
    expect(result.current.character.hunger).toBe(4);
    expect(result.current.character.locked).toBe(true);
  });

  it("normalises health and willpower on every change (R12)", () => {
    const { result } = renderHook(() => useCharacter());
    act(() => result.current.setHealth(["", "superficial", "aggravated", ""]));
    expect(result.current.character.health).toEqual(["aggravated", "superficial", "", ""]);
    act(() => result.current.setWillpower(["", "superficial"]));
    expect(result.current.character.willpower).toEqual(["superficial", ""]);
  });

  it("normalises a mismatched initial track length", () => {
    const initial = { ...blankCharacter(), health: ["", "aggravated"] as Box[] };
    const { result } = renderHook(() => useCharacter(initial));
    expect(result.current.character.health).toEqual(["aggravated", "", "", ""]);
  });
});
