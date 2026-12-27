import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DOUBLE_MS, HOLD_MS, MOVE_PX, usePress } from "@/components/neon/use-press";

const opened = vi.fn();
function Press({ name = "Craft" }: { name?: string }) {
  return (
    <button type="button" {...usePress(() => opened(name))}>
      {name}
    </button>
  );
}
const button = (name = "Craft") => screen.getByRole("button", { name });
const click = (name?: string, detail = 1) => fireEvent.click(button(name), { detail });
const down = (init: object = {}) => fireEvent.pointerDown(button(), { button: 0, isPrimary: true, clientX: 50, clientY: 50, ...init });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  opened.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("usePress (1.13): a double-click or a hold, not a click", () => {
  it("has the planned timings", () => expect([HOLD_MS, DOUBLE_MS, MOVE_PX]).toEqual([500, 400, 10]));

  it.each<[string, number, () => void]>([
    ["one click, the clock at 0", 0, () => click()],
    ["two clicks 399 ms apart", 1, () => (click(), wait(399), click())],
    ["two clicks 401 ms apart", 0, () => (click(), wait(401), click())],
    ["three quick clicks", 1, () => (click(), wait(50), click(), wait(50), click())],
    ["a 500 ms hold, then up and its click", 1, () => (down(), wait(500), fireEvent.pointerUp(button()), click())],
    ["down for 499 ms, up, click", 0, () => (down(), wait(499), fireEvent.pointerUp(button()), click(), wait(600))],
    ["down, 11 px away, wait", 0, () => (down(), fireEvent.pointerMove(button(), { clientX: 61, clientY: 50 }), wait(600))],
    ["down, 5 px away, wait", 1, () => (down(), fireEvent.pointerMove(button(), { clientX: 50, clientY: 55 }), wait(500))],
    ["down, then the page scrolls", 0, () => (down(), fireEvent.pointerCancel(button()), wait(600))],
    ["right button down", 0, () => (down({ button: 2 }), wait(600))],
    ["Enter or Space", 1, () => click(undefined, 0)],
    ["a hold with no click after it, then a double-click", 2, () => (down(), wait(500), down(), click(), down(), click())],
  ])("%s opens %i times", (_name, times, press) => {
    render(<Press />);
    press();
    expect(opened).toHaveBeenCalledTimes(times);
  });

  it("gone during a hold: nothing opens", () => {
    const { unmount } = render(<Press />);
    down();
    unmount();
    wait(600);
    expect(opened).not.toHaveBeenCalled();
  });

  it("a click on one and then on another opens nothing", () => {
    render(
      <>
        <Press />
        <Press name="Drive" />
      </>,
    );
    click("Craft");
    click("Drive");
    expect(opened).not.toHaveBeenCalled();
  });

  it("no long-press menu on a touch screen; a mouse keeps its right-click menu", () => {
    render(<Press />);
    down({ pointerType: "touch" });
    expect(fireEvent.contextMenu(button())).toBe(false);
    down({ pointerType: "mouse", button: 2 });
    expect(fireEvent.contextMenu(button())).toBe(true);
  });
});
