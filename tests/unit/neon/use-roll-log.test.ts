import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRollLog } from "@/components/neon/use-roll-log";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { readSheet } from "@/lib/sheet/read";
import { MARGUERITE } from "./helpers";

afterEach(() => vi.restoreAllMocks());

/** A stand-in for the active character whose saves can be refused, to reach the roll log's refusal paths. */
function character(text: string, outcome: () => "saved" | "refused") {
  const make = (t: string): ActiveSheet => {
    const r = readSheet(t);
    if (!r.ok) throw new Error(r.error.message);
    return {
      storageKey: "kk.sheet.a",
      text: t,
      sheet: r.sheet,
      warnings: [],
      locked: false,
      saveState: "saved",
      editError: null,
      taps: [],
      spending: null,
      actions: {
        applyText: (next: string) => {
          const o = outcome();
          if (o === "saved") current = make(next);
          return o;
        },
      } as unknown as ActiveSheet["actions"],
    };
  };
  let current = make(text);
  return { get: () => current };
}

describe("roll log: a refused save during a reroll (v1.02)", () => {
  it("reroll of a Blood Surge whose new text is refused keeps the surge waiting and Hunger as it was", () => {
    let face = 1;
    vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
      a[0] = face - 1;
      return a;
    }) as unknown as typeof crypto.getRandomValues);
    let refuse = false;
    const c = character(MARGUERITE, () => (refuse ? "refused" : "saved"));
    const { result, rerender } = renderHook(({ a }) => useRollLog(a), { initialProps: { a: c.get() } });
    act(() => void result.current.run("bs"));
    rerender({ a: c.get() });
    expect(c.get().sheet.tracking.hunger).toBe(3);
    expect(result.current.surge).toBe(2);
    refuse = true;
    face = 8; // the re-run holds Hunger at 2, so its new text must be saved, and is refused
    act(() => void result.current.run("rr"));
    rerender({ a: c.get() });
    expect(result.current.entries[0]).toMatchObject({ kind: "error", text: "That change would leave a file that doesn't open, so nothing changed" });
    expect(result.current.surge).toBe(2);
    expect(c.get().sheet.tracking.hunger).toBe(3);
  });
});
