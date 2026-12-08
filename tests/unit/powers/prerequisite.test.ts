import { describe, expect, it } from "vitest";
import { parseAmalgam, parsePrerequisite } from "@/lib/powers/prerequisite";

describe("reading prerequisites", () => {
  it("one power", () => expect(parsePrerequisite("Mesmerize")).toEqual([[{ kind: "name", name: "Mesmerize" }]]));
  it("either of two", () =>
    expect(parsePrerequisite("Cloud Memory or Forgetful Mind")).toEqual([[{ kind: "name", name: "Cloud Memory" }, { kind: "name", name: "Forgetful Mind" }]]));
  it("a comma list needs both", () =>
    expect(parsePrerequisite("Ashes to Ashes, Binding Fetter")).toEqual([[{ kind: "name", name: "Ashes to Ashes" }], [{ kind: "name", name: "Binding Fetter" }]]));
  it("and binds looser than or", () =>
    expect(parsePrerequisite("Animal Messenger and Compel or Mesmerize")).toEqual([
      [{ kind: "name", name: "Animal Messenger" }],
      [{ kind: "name", name: "Compel" }, { kind: "name", name: "Mesmerize" }],
    ]));
  it("a clan", () => expect(parsePrerequisite("Tzimisce")).toEqual([[{ kind: "clan", key: "tzimisce" }]]));
});

describe("reading amalgams", () => {
  it("one word", () => expect(parseAmalgam("Animalism 1")).toEqual({ kind: "dots", discipline: "animalism", dots: 1 }));
  it("two words", () => expect(parseAmalgam("Blood Sorcery 2")).toEqual({ kind: "dots", discipline: "blood_sorcery", dots: 2 }));
  it("not a Discipline", () => expect(parseAmalgam("Mesmerize")).toBeNull());
});
