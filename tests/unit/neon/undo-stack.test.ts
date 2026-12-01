import { describe, expect, it } from "vitest";
import { UNDO_LIMIT, pop, push, top, type Step } from "@/components/neon/undo-stack";

const step = (n: number, over: Partial<Step> = {}): Step => ({
  input: `cmd ${n}`,
  entryId: n,
  storageKey: "kk.sheet.a",
  before: `before ${n}`,
  after: `after ${n}`,
  lastRollBefore: null,
  surgeBefore: 0,
  kind: "hunger",
  ...over,
});
const now = (text: string, over: { storageKey?: string | null; locked?: boolean } = {}) => ({
  storageKey: "kk.sheet.a",
  locked: false,
  text,
  ...over,
});

describe("undo stack", () => {
  it("keeps the newest 30 steps", () => {
    let steps: Step[] = [];
    for (let i = 1; i <= UNDO_LIMIT + 5; i++) steps = push(steps, step(i));
    expect(UNDO_LIMIT).toBe(30);
    expect(steps).toHaveLength(30);
    expect(steps[0].entryId).toBe(6);
    expect(steps.at(-1)!.entryId).toBe(35);
  });

  it("an empty stack has nothing to undo", () => {
    expect(top([], now("x"))).toEqual({ ok: false, message: "Nothing to undo", clear: false });
  });

  it("a sheet changed since the step stops undo and clears the stack", () => {
    const r = top([step(1)], now("something else"));
    expect(r).toEqual({ ok: false, clear: true, message: 'The sheet changed since "cmd 1" (a tap, an import or another character), so undo stops here' });
    expect(top([step(1)], now("after 1", { storageKey: "kk.sheet.b" }))).toMatchObject({ ok: false, clear: true });
  });

  it("a build step waits for unlocking and is kept", () => {
    expect(top([step(1, { kind: "xp" })], now("after 1", { locked: true }))).toEqual({
      ok: false,
      clear: false,
      message: 'Unlock editing (More) to take back "cmd 1"',
    });
  });

  it("a matching step is returned; pop removes it", () => {
    const steps = [step(1), step(2)];
    expect(top(steps, now("after 2"))).toEqual({ ok: true, step: steps[1] });
    expect(pop(steps)).toEqual([steps[0]]);
  });
});
