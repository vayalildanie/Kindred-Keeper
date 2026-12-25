import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Die, Roll } from "@/lib/rules/dice";
import { chances } from "@/lib/rules/odds";
import { planWillpower, previewWillpower, suggestWillpower, willpowerOdds } from "@/lib/rules/willpower";
import { readSheet } from "@/lib/sheet/read";
import type { Sheet, Track } from "@/lib/sheet/types";

const n = (value: number): Die => ({ value, hunger: false });
const h = (value: number): Die => ({ value, hunger: true });
const surge = (value: number): Die => ({ value, hunger: false, surge: true });
const roll = (dice: Die[], difficulty = 3, rerolled = false): Roll => ({ dice, difficulty, rerolled });
const TRACK = { max: 5, superficial: 1, aggravated: 0 } as Track;
const FULL = { max: 5, superficial: 3, aggravated: 2 } as Track;

const read = readSheet(readFileSync(join(process.cwd(), "schema/sheet-fixtures/full-toreador/input.yaml"), "utf8"));
if (!read.ok) throw new Error(read.error.message);
const sheet: Sheet = read.sheet;

describe("suggestWillpower: what the Willpower chip writes (v1.12)", () => {
  it.each<[string, Die[], string]>([
    ["one failed", [n(8), n(7), n(6), n(3), h(2), h(2)], "4"],
    ["two failed", [n(8), n(7), n(4), n(2), h(1)], "3 4"],
    ["two failed among more Hunger dice", [n(4), n(2), h(3), h(2), h(1)], "1 2"],
    ["three failed, no Hunger dice", [n(8), n(7), n(6), n(4), n(3), n(2)], "4 5 6"],
    ["four failed: the three highest", [n(9), n(5), n(4), n(3), n(2), h(5)], "2 3 4"],
    ["Blood Surge dice, listed after the others", [n(8), n(4), n(2), surge(5), surge(3)], "2 4 5"],
  ])("%s", (_, dice, picks) => {
    const s = suggestWillpower(roll(dice), TRACK);
    expect(s.value).toBe(`willpower ${picks}`);
    expect(s.value.slice(s.start, s.end)).toBe(picks);
  });

  it.each<[string, Roll | null, Track]>([
    ["nothing failed", roll([n(8), n(7), h(1)]), TRACK],
    ["only Hunger dice", roll([h(9), h(4), h(3), h(2), h(1)]), TRACK],
    ["no roll yet", null, TRACK],
    ["already re-rolled", roll([n(3)], 3, true), TRACK],
    ["no Willpower left", roll([n(3)]), FULL],
  ])("%s: only the command, ready for numbers", (_, last, track) => {
    expect(suggestWillpower(last, track)).toEqual({ value: "willpower ", start: 10, end: 10 });
  });
});

describe("planWillpower: the one check for the command and the pop-up", () => {
  it.each<[string, Roll | null, Track, number[] | null, string]>([
    ["no roll", null, TRACK, null, "Nothing to re-roll yet"],
    ["already re-rolled", roll([n(3)], 3, true), TRACK, null, "That roll already used its Willpower re-roll"],
    ["Impaired", roll([n(3)]), FULL, null, "Impaired: no undamaged Willpower to spend"],
    ["only Hunger dice", roll([h(3)]), TRACK, null, "That roll has no normal dice to re-roll"],
    ["nothing failed", roll([n(8), h(1)]), TRACK, null, "No failed normal dice. Pick dice by number, e.g. willpower 1 2 3"],
    ["no such die", roll([n(8), h(1)]), TRACK, [2], "There is no normal die 2"],
    ["picked twice", roll([n(8), n(2)]), TRACK, [2, 2], "Die 2 is picked twice"],
  ])("%s", (_, last, track, picks, reason) => expect(planWillpower(last, track, picks)).toEqual({ ok: false, reason }));

  it("keeps the player's picks, successes included", () => {
    const last = roll([n(8), n(2), h(1)]);
    expect(planWillpower(last, TRACK, [1])).toEqual({ ok: true, roll: last, picks: [1] });
  });
});

describe("previewWillpower: the line being typed", () => {
  const last = roll([n(8), n(4), n(2), h(6), h(1)]);

  it.each(["willpower", "wp", "WP", "/willpower", "willpower "])("%j shows the automatic dice", (line) => {
    const p = previewWillpower(line, sheet, last);
    expect(p).toMatchObject({ ok: true, roll: last });
    expect([...(p as { picks: number[] }).picks].sort()).toEqual([2, 3]);
  });

  it.each(["willpower 2", "willpower 2,", "willpower 2, ", "wp 2 "])("%j shows die 2", (line) => {
    expect(previewWillpower(line, sheet, last)).toMatchObject({ ok: true, picks: [2] });
  });

  it.each([
    ["willpower 9", "There is no normal die 9"],
    ["willpower 2 2", "Die 2 is picked twice"],
    ["willpower 1 2 3 1", "Pick up to 3 dice"],
  ])("%j says why not", (line, reason) => expect(previewWillpower(line, sheet, last)).toEqual({ ok: false, reason }));

  it("says why when there is nothing to re-roll", () => {
    expect(previewWillpower("willpower", sheet, null)).toEqual({ ok: false, reason: "Nothing to re-roll yet" });
    expect(previewWillpower("willpower", sheet, roll([h(3), h(2)]))).toEqual({ ok: false, reason: "That roll has no normal dice to re-roll" });
  });

  it.each(["(dex) diff 2; willpower", "(dex)", "will", "willpower x", "willpowerful", ""])("%j is not a Willpower line", (line) => {
    expect(previewWillpower(line, sheet, last)).toBeNull();
  });
});

describe("willpowerOdds", () => {
  const last = roll([n(8), n(4), n(2), h(6), h(1)]);

  it("rolls the picked dice and keeps the rest", () => {
    expect(willpowerOdds(planWillpower(last, TRACK, null))).toEqual(chances(2, 0, 3, [n(8), h(6), h(1)]));
    expect(willpowerOdds(planWillpower(last, TRACK, [1]))).toEqual(chances(1, 0, 3, [n(4), n(2), h(6), h(1)]));
  });

  it("has none without a difficulty, or when Willpower can't be used", () => {
    expect(willpowerOdds(planWillpower(roll([n(4)], 0), TRACK, null))).toBeNull();
    expect(willpowerOdds(planWillpower(null, TRACK, null))).toBeNull();
  });
});
