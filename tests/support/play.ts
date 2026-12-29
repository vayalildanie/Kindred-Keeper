/** The app without its screens: the active character and its roll log, as the shell wires them. */
import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { useRollLog } from "@/components/neon/use-roll-log";
import { useActiveSheet, type ActiveSheet } from "@/lib/character/use-active-sheet";
import { createSheet, loadText, setActiveKey, setLocked } from "@/lib/storage/sheets";

/** Dice that follow from a number, so a failing run replays the same. */
export function seededDice(seed: number) {
  let n = seed >>> 0;
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((a: Uint32Array) => {
    n = (Math.imul(n, 1103515245) + 12345) >>> 0;
    a[0] = (n >>> 16) % 10;
    return a;
  }) as unknown as typeof crypto.getRandomValues);
}

/** Opens `text` as the only stored character. */
export function play(text: string, { locked = true } = {}) {
  localStorage.clear();
  const key = createSheet(text);
  setActiveKey(key);
  setLocked(locked);
  const mount = () =>
    renderHook(() => {
      const a = useActiveSheet();
      return { a, log: useRollLog(a) };
    });
  let hook = mount();
  const app = {
    key,
    active: () => hook.result.current.a as ActiveSheet,
    log: () => hook.result.current.log,
    stored: () => loadText(key),
    run: (line: string) => act(() => void hook.result.current.log.run(line)),
    act: (change: (actions: ActiveSheet["actions"]) => unknown) => act(() => void change((hook.result.current.a as ActiveSheet).actions)),
    reload: () => {
      hook.unmount();
      hook = mount();
    },
    close: () => hook.unmount(),
  };
  return app;
}
