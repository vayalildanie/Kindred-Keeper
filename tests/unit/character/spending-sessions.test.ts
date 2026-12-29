import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { LIST_FOR, powerList } from "@/lib/powers/list";
import { ATTRIBUTES, DISCIPLINES, SKILLS } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";
import { settings, slow } from "../../support/generated";
import { play } from "../../support/play";
import { openSheet, sample } from "../../support/samples";
import { price } from "../../support/v5-prices";

type Actions = ActiveSheet["actions"];
const RITE_NAMES = Object.fromEntries(
  Object.keys(LIST_FOR).map((key) => [key, powerList().filter((e) => e.discipline === key && e.kind !== "power" && e.approved).slice(0, 12).map((e) => e.name)]),
);

const dots = fc.integer({ min: 0, max: 5 });
const section = fc.constantFrom("merits" as const, "backgrounds" as const, "loresheets" as const);
// The skills whose first specialty is free come up more often.
const skill = fc.oneof(fc.constantFrom("academics", "craft", "performance", "science"), fc.constantFrom(...SKILLS));
const advantage = fc.constantFrom("Zed", "Haven", "Herd");
/** A reload in the middle works out the session's start again from the open receipt. */
const RELOAD = "reload";
const step: fc.Arbitrary<{ what: string; do: (a: Actions) => unknown }> = fc.oneof(
  fc.constant({ what: RELOAD, do: () => undefined }),
  fc.tuple(fc.constantFrom(...ATTRIBUTES), dots).map(([k, n]) => ({ what: `${k} ${n || 1}`, do: (a: Actions) => a.setTrait("attributes", k, n || 1) })),
  fc.tuple(skill, dots).map(([k, n]) => ({ what: `${k} ${n}`, do: (a: Actions) => a.setTrait("skills", k, n) })),
  fc.tuple(fc.constantFrom(...DISCIPLINES), dots).map(([k, n]) => ({ what: `${k} ${n}`, do: (a: Actions) => a.setDisciplineDots(k, n) })),
  fc.integer({ min: 0, max: 5 }).map((n) => ({ what: `Blood Potency ${n}`, do: (a: Actions) => a.setBloodPotency(n) })),
  fc
    .tuple(fc.constantFrom(...Object.keys(LIST_FOR)), fc.option(dots, { nil: undefined }), fc.integer({ min: 0, max: 11 }), fc.boolean())
    .map(([k, n, i, add]) => {
      const change = [{ list: LIST_FOR[k], names: [RITE_NAMES[k][i % RITE_NAMES[k].length]] }];
      return { what: `${k} ${n ?? "same"} ${add ? "+" : "−"} rite ${i}`, do: (a: Actions) => a.editDiscipline(k, { ...(n === undefined ? {} : { dots: n }), ...(add ? { add: change } : { remove: change }) }) };
    }),
  fc.tuple(skill, fc.constantFrom("One", "Two", "Three"), fc.boolean()).map(([k, name, add]) => ({
    what: `${add ? "+" : "−"} ${k} (${name})`,
    do: (a: Actions) => (add ? a.addSpecialty(k, name) : a.removeSpecialty(k, name)),
  })),
  fc.tuple(section, advantage, fc.integer({ min: 1, max: 6 })).map(([s, name, n]) => ({ what: `+ ${s} ${name} ${n}`, do: (a: Actions) => a.addAdvantage(s, { name, dots: n, note: "" }) })),
  fc.tuple(section, advantage, fc.integer({ min: 1, max: 6 })).map(([s, name, n]) => ({ what: `${s} ${name} ${n}`, do: (a: Actions) => a.editAdvantage(s, name, { dots: n }) })),
  fc.tuple(section, advantage).map(([s, name]) => ({ what: `− ${s} ${name}`, do: (a: Actions) => a.removeAdvantage(s, name) })),
);

const named = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => (a.name < b.name ? -1 : 1));
/** The sheet apart from its receipts. The app rewrites `disciplines:` in one fixed order, so order there doesn't count. */
const apart = (s: Sheet) => ({
  ...s,
  receipts: [],
  disciplines: [...s.disciplines]
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((d) => ({ ...d, powers: named(d.powers), rituals: named(d.rituals), ceremonies: named(d.ceremonies), formulae: named(d.formulae) })),
});
const asClan = (clan: string, spent: number) =>
  sample("marguerite").replace("clan: Toreador", `clan: ${clan}`).replace(/experience:.*$/m, `experience: { earned: 60, spent: ${spent} }`);

describe("random spending sessions: the total is right after every step", () => {
  it.each([
    ["Toreador", asClan("Toreador", 15), 15],
    ["Caitiff", asClan("Caitiff", 0), 0],
    ["an unknown clan", asClan("Velvet Court", 15), 15],
    ["Thin-blood", sample("danny-v"), 37],
  ])("%s", { timeout: slow(60_000) }, async (_, text, spentBefore) => {
    let charged = 0;
    await fc.assert(
      fc.property(fc.array(step, { minLength: 12, maxLength: 18 }), (steps) => {
        const app = play(text, { locked: false });
        try {
          app.act((a) => a.setSpending(true));
          const start = app.active().sheet;
          expect(start.tracking.experience.spent).toBe(spentBefore);
          for (const s of steps) {
            if (s.what === RELOAD) {
              app.reload();
              // With nothing bought yet there is no open receipt, so the session starts afresh.
              if (app.active().spending === null) app.act((a) => a.setSpending(true));
            } else app.act(s.do);
            const now = app.active().sheet;
            const want = { earned: start.tracking.experience.earned, spent: spentBefore + price(start, now) };
            expect(now.tracking.experience, s.what).toEqual(want);
            expect(openSheet(app.stored()!).tracking.experience, `${s.what}, in the file`).toEqual(want);
            if (want.spent > spentBefore) charged++;
          }
          const last = app.active().sheet;
          app.act((a) => a.setLocked(true));
          if (app.active().sheet.receipts.length === start.receipts.length) {
            expect(apart(last)).toEqual(apart(start));
            return;
          }
          app.run("undo");
          expect(apart(app.active().sheet)).toEqual(apart(start));
          app.run("redo");
          expect(apart(app.active().sheet)).toEqual(apart(last));
        } finally {
          app.close();
        }
      }),
      settings(4),
    );
    expect(charged).toBeGreaterThan(15);
  });
});
