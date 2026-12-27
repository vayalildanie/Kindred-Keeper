import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

export const HOLD_MS = 500;
export const DOUBLE_MS = 400;
/** A hold ends when the pointer moves further than this: that's a scroll or a drag. */
export const MOVE_PX = 10;

/**
 * 1.13: opens something on a double-click or a press-and-hold, the same with a mouse and a finger; one click does
 * nothing. Enter and Space open it at once (such a click has `detail` 0). It times two clicks itself, since a phone's
 * browser may not send `dblclick`. Spread the result on a button.
 */
export function usePress(onOpen: () => void) {
  const lastClick = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef({ x: 0, y: 0, touch: false });
  /** A hold has just opened it, so the click that comes with letting go doesn't count. */
  const held = useRef(false);

  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const open = () => {
    lastClick.current = null;
    onOpen();
  };

  return {
    onPointerDown(e: PointerEvent) {
      stop();
      held.current = false;
      start.current = { x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" };
      if (e.button !== 0) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        held.current = true;
        open();
      }, HOLD_MS);
    },
    onPointerMove(e: PointerEvent) {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_PX) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu(e: MouseEvent) {
      // A phone's own long-press menu would cover the pop-up.
      if (start.current.touch) e.preventDefault();
    },
    onClick(e: MouseEvent) {
      if (e.detail === 0) return open();
      if (held.current) {
        held.current = false;
        return;
      }
      const now = Date.now();
      if (lastClick.current !== null && now - lastClick.current <= DOUBLE_MS) open();
      else lastClick.current = now;
    },
  };
}
