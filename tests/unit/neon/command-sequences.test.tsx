import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COMMAND_NAMES, planPool } from "@/lib/rules/command";
import { waitingSurge } from "@/lib/rules/receipt-entry";
import { undoLast } from "@/lib/sheet/changes";
import { RECEIPT_LIMIT } from "@/lib/sheet/receipts";
import type { Sheet } from "@/lib/sheet/types";
import { settings, slow } from "../../support/generated";
import { play, seededDice } from "../../support/play";
import { openSheet, sample } from "../../support/samples";

afterEach(() => vi.restoreAllMocks());

const amount = fc.integer({ min: 0, max: 30 });
const digit = fc.integer({ min: 0, max: 9 });
const signed = fc.integer({ min: -9, max: 9 }).map((n) => (n > 0 ? `+${n}` : String(n)));
const optional = <T,>(a: fc.Arbitrary<T>) => fc.option(a, { nil: "" });

/** Every command the command line completes, except the two that only change what is shown. */
const COMMANDS: Record<string, fc.Arbitrary<string>> = {
  rouse: fc.constantFrom("rouse", "r", "rouse 2", "rouse 3"),
  bloodsurge: fc.constantFrom("bs", "bloodsurge"),
  mend: fc.constantFrom("mend", "mend 2", "mend 3", "mend agg"),
  rest: fc.oneof(fc.constantFrom("rest", "rest agg"), amount.map((n) => `rest ${n}`)),
  undo: fc.constantFrom("undo", "u"),
  redo: fc.constant("redo"),
  reroll: fc.constantFrom("reroll", "rr"),
  willpower: fc.oneof(fc.constant("wp"), fc.array(fc.integer({ min: 1, max: 9 }), { minLength: 1, maxLength: 3 }).map((p) => `wp ${p.join(" ")}`)),
  hunger: fc.oneof(signed, digit).map((n) => `hunger ${n}`),
  feed: digit.map((n) => `feed ${n}`),
  damage: fc.tuple(amount, fc.constantFrom("", " agg"), fc.constantFrom("", " wp")).map(([n, type, track]) => `dmg ${n}${type}${track}`),
  stain: optional(signed).map((n) => `stain ${n}`.trim()),
  humanity: fc.integer({ min: 0, max: 12 }).map((n) => `humanity ${n}`),
  remorse: fc.constant("remorse"),
  xp: amount.map((n) => `xp +${n}`),
};
const roll = fc
  .tuple(
    fc.constantFrom("dex, stealth", "cha, performance", "wits", "6", "resolve, -9", "str, brawl, 2"),
    fc.shuffledSubarray(["diff 2", "specialty", "bs", "rouse"]),
  )
  .map(([pool, modifiers]) => `(${pool}) ${modifiers.join(" + ")}`.trim());
const command = fc.oneof({ weight: 5, arbitrary: roll }, ...Object.values(COMMANDS).map((arbitrary) => ({ weight: 1, arbitrary })), {
  weight: 2,
  arbitrary: COMMANDS.damage,
});

type Step = { run: string } | { tap: "hunger" | "health"; to: number } | { reload: true };
const step: fc.Arbitrary<Step> = fc.oneof(
  { weight: 16, arbitrary: command.map((run) => ({ run })) },
  { weight: 2, arbitrary: fc.array(command, { minLength: 2, maxLength: 3 }).map((parts) => ({ run: parts.join("; ") })) },
  { weight: 2, arbitrary: fc.record({ tap: fc.constantFrom("hunger" as const, "health" as const), to: fc.integer({ min: 0, max: 4 }) }) },
  { weight: 1, arbitrary: fc.constant({ reload: true as const }) },
);

const apart = (s: Sheet) => ({ ...s, receipts: [] });
/** A line that takes a receipt away or puts one back, alone or in a chain: more than one new receipt changes. */
const REWINDS = /(^|; )(undo|u|redo|reroll|rr)(;|$)/;
const topNo = (s: Sheet) => s.receipts.at(-1)?.no ?? 0;

it("the generator knows every play command", () => {
  expect(Object.keys(COMMANDS).sort()).toEqual(COMMAND_NAMES.filter((n) => n !== "help" && n !== "clear").sort());
});

describe("any mix of commands, taps and reloads", () => {
  it.each(["marguerite", "danny-v", "dracula-xp-test"])("%s: always a sound file, and undo, redo and reroll are exact", { timeout: slow(60_000) }, async (name) => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.array(step, { minLength: 1, maxLength: 24, size: "max" }), (seed, steps) => {
        seededDice(seed);
        const app = play(sample(name));
        try {
          for (const s of steps) {
            const text = app.active().text;
            const before = app.active().sheet;
            if ("reload" in s) app.reload();
            else if ("tap" in s) app.act((a) => (s.tap === "hunger" ? a.setHunger(s.to) : a.setTrack("health", { superficial: s.to, aggravated: 0 })));
            else app.run(s.run);

            const { text: now, sheet, warnings } = app.active();
            const t = sheet.tracking;
            expect(app.stored()).toBe(now);
            expect(warnings.filter((w) => w.code === "out-of-range" || w.code === "bad-receipt")).toEqual([]);
            expect(sheet.receipts.length).toBeLessThanOrEqual(RECEIPT_LIMIT);
            expect(t.hunger).toBeGreaterThanOrEqual(0);
            expect(t.hunger).toBeLessThanOrEqual(5);
            expect(t.humanity.rating + t.humanity.stains).toBeLessThanOrEqual(10);
            for (const track of [t.health, t.willpower]) expect(track.superficial + track.aggravated).toBeLessThanOrEqual(track.max);

            if ("reload" in s) expect(now).toBe(text);
            if (!("run" in s) || now === text) continue;

            if (/^(reroll|rr)$/.test(s.run)) {
              const [was, is] = [before.receipts.at(-1)!, sheet.receipts.at(-1)!];
              const start = undoLast(text);
              if (!start.ok) throw new Error(start.message);
              const from = openSheet(start.text);
              expect([sheet.receipts.length, is.input, is.kind, is.rerollOf]).toEqual([before.receipts.length, was.input, was.kind, was.rerollOf]);
              if (is.kind === "roll") expect(is.roll!.dice).toHaveLength(planPool(is.input, from, waitingSurge(from.receipts))!.total);
              const again = undoLast(now);
              expect(again.ok && openSheet(again.text)).toEqual(from);
            } else if (topNo(sheet) === topNo(before) + 1 && !REWINDS.test(s.run)) {
              app.run("undo");
              expect(apart(app.active().sheet)).toEqual(apart(before));
              expect(app.active().sheet.receipts).toEqual(before.receipts.length === RECEIPT_LIMIT ? before.receipts.slice(1) : before.receipts);
              app.run("redo");
              expect(app.active().text).toBe(now);
            }
          }
        } finally {
          app.close();
        }
      }),
      settings(7),
    );
  });
});

describe("rerolls, reloads and the 30-receipt limit", () => {
  const threes = () =>
    vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
      a[0] = 2;
      return a;
    }) as unknown as typeof crypto.getRandomValues);
  const stretch = (app: ReturnType<typeof play>, change: Parameters<typeof app.act>[0]) => {
    app.act((a) => a.setLocked(false));
    app.act(change);
    app.act((a) => a.setLocked(true));
  };

  it.each([
    ["an advantage's dots", "(6, haven)", "backgrounds", "Haven", { dots: 4 }, 8],
    ["an advantage's name", "(6, haven)", "backgrounds", "Haven", { name: "Safe House" }, 8],
    ["a flaw's dots", "(6, prey exclusion)", "flaws", "Prey Exclusion (Mortals)", { dots: 4 }, 5],
    ["a flaw's name", "(6, prey exclusion)", "flaws", "Prey Exclusion (Mortals)", { name: "Picky" }, 5],
  ] as const)("%s changed after the roll: reroll is refused until that edit is undone", (_, line, section, name, change, dice) => {
    threes();
    const app = play(sample("marguerite").replace(/^backgrounds:.*$/m, (l) => `${l}\n  Haven: 2`));
    app.run(line);
    expect(app.active().sheet.receipts.at(-1)!.roll!.dice).toHaveLength(dice);
    stretch(app, (a) => a.editAdvantage(section, name, change));
    const edited = app.active().text;
    app.run("reroll");
    expect(app.active().text).toBe(edited);
    expect(app.log().entries[0]).toMatchObject({ kind: "error", text: expect.stringMatching(/^Nothing to reroll: /) });
    app.run("undo");
    app.run("reroll");
    expect(app.active().sheet.receipts).toHaveLength(1);
    expect(app.active().sheet.receipts[0]).toMatchObject({ input: line });
    expect(app.active().sheet.receipts[0].roll!.dice).toHaveLength(dice);
    app.close();
  });

  it("an inline Blood Surge, a Willpower re-roll and its reroll undo back to the start", () => {
    threes();
    const app = play(sample("marguerite"));
    const start = app.active().sheet;
    for (const line of ["(dex, stealth) bs", "wp", "reroll", "undo", "undo"]) app.run(line);
    expect(app.active().sheet).toEqual(start);
    app.close();
  });

  it("a reload keeps a waiting Blood Surge, and forgets redo", () => {
    threes();
    const app = play(sample("marguerite"));
    app.run("bs");
    app.reload();
    expect(app.log().surge).toBe(2);
    app.run("(3)");
    expect(app.active().sheet.receipts.at(-1)!.roll!.dice).toHaveLength(5);
    app.run("undo");
    expect(app.log().surge).toBe(2);
    app.reload();
    app.run("redo");
    expect(app.log().entries[0]).toMatchObject({ kind: "error", text: "Nothing to redo" });
    app.close();
  });

  it("35 changes keep 30 receipts, and exactly 30 undos", { timeout: slow(30_000) }, () => {
    const app = play(sample("marguerite"));
    const start = app.active().sheet.tracking.experience.earned;
    for (let i = 0; i < 35; i++) app.run("xp +1");
    expect(app.active().sheet.receipts).toHaveLength(30);
    for (let i = 0; i < 30; i++) app.run("undo");
    expect([app.active().sheet.receipts.length, app.active().sheet.tracking.experience.earned]).toEqual([0, start + 5]);
    app.run("undo");
    expect(app.log().entries[0]).toMatchObject({ kind: "error", text: "Nothing to undo" });
    app.close();
  });
});
