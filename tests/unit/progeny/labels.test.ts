// @vitest-environment node
import { describe, expect, it } from "vitest";
import copy from "../../../schema/copy.json";
import { ATTRIBUTES, SKILLS } from "@/lib/progeny/defaults";
import { ATTRIBUTE_IDS, SKILL_IDS, labelFor, type TraitGroups } from "@/lib/progeny/labels";
import { blankDocument } from "@/lib/progeny/document";

const flat = (g: TraitGroups) => Object.values(g).flat();

describe("trait ids", () => {
  it("flattened ids equal the contract key sets exactly", () => {
    expect([...flat(ATTRIBUTE_IDS)].sort()).toEqual([...ATTRIBUTES].sort());
    expect([...flat(SKILL_IDS)].sort()).toEqual([...SKILLS].sort());
  });
  it("groups are physical/social/mental", () => {
    expect(Object.keys(ATTRIBUTE_IDS)).toEqual(["physical", "social", "mental"]);
    expect(Object.keys(SKILL_IDS)).toEqual(["physical", "social", "mental"]);
    expect(SKILL_IDS.social[0]).toBe("animal ken");
  });
});

describe("labelFor", () => {
  const doc = blankDocument();
  it("has a copy entry for all 9 attributes and 27 skills", () => {
    expect(flat(ATTRIBUTE_IDS)).toHaveLength(9);
    expect(flat(SKILL_IDS)).toHaveLength(27);
    for (const id of flat(ATTRIBUTE_IDS)) expect(copy).toHaveProperty([`attributes.${id}`]);
    for (const id of flat(SKILL_IDS)) expect(copy).toHaveProperty([`skills.${id}`]);
  });
  it("returns the default display name", () => {
    expect(labelFor(doc, "skills.animal ken")).toBe("Animal Ken");
    expect(labelFor(doc, "attributes.stamina")).toBe("Stamina");
  });
  it("honours a text override", () => {
    const o = { ...doc, text: { "skills.animal ken": "Beasts" } };
    expect(labelFor(o, "skills.animal ken")).toBe("Beasts");
  });
  it("falls back to the key's last segment for unknown keys", () => {
    expect(labelFor(doc, "skills.custom thing")).toBe("custom thing");
  });
});
