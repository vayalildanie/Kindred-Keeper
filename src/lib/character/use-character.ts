"use client";

import { useCallback, useState } from "react";
import type { Box } from "@/lib/rules/ratings";
import { healthMax, normaliseTrack, resizeTrack, willpowerMax } from "@/lib/rules/vitals";
import { blankCharacter, type AttributeName, type DraftCharacter, type SkillName } from "./blank";

export interface CharacterActions {
  setAttribute(name: AttributeName, value: number): void;
  setSkill(name: SkillName, value: number): void;
  setHealth(boxes: Box[]): void;
  setWillpower(boxes: Box[]): void;
  setHunger(value: number): void;
  setLocked(locked: boolean): void;
}

function normalise(c: DraftCharacter): DraftCharacter {
  const { Stamina, Composure, Resolve } = c.attributes;
  return {
    ...c,
    health: resizeTrack(c.health, healthMax(Stamina)),
    willpower: resizeTrack(c.willpower, willpowerMax(Composure, Resolve)),
  };
}

export function useCharacter(initial?: DraftCharacter): { character: DraftCharacter } & CharacterActions {
  const [character, setCharacter] = useState<DraftCharacter>(() => normalise(initial ?? blankCharacter()));

  const setAttribute = useCallback((name: AttributeName, value: number) => {
    setCharacter((c) => {
      const attributes = { ...c.attributes, [name]: value };
      return {
        ...c,
        attributes,
        health: resizeTrack(c.health, healthMax(attributes.Stamina)),
        willpower: resizeTrack(c.willpower, willpowerMax(attributes.Composure, attributes.Resolve)),
      };
    });
  }, []);
  const setSkill = useCallback((name: SkillName, value: number) => {
    setCharacter((c) => ({ ...c, skills: { ...c.skills, [name]: { ...c.skills[name], value } } }));
  }, []);
  const setHealth = useCallback(
    (health: Box[]) => setCharacter((c) => ({ ...c, health: normaliseTrack(health) })),
    [],
  );
  const setWillpower = useCallback(
    (willpower: Box[]) => setCharacter((c) => ({ ...c, willpower: normaliseTrack(willpower) })),
    [],
  );
  const setHunger = useCallback((hunger: number) => setCharacter((c) => ({ ...c, hunger })), []);
  const setLocked = useCallback((locked: boolean) => setCharacter((c) => ({ ...c, locked })), []);

  return { character, setAttribute, setSkill, setHealth, setWillpower, setHunger, setLocked };
}
