import { useRef, useState, type KeyboardEvent } from "react";

/**
 * Roving tabindex for a group of buttons: the group is one Tab stop (the last-focused
 * button, else `defaultIndex`), and arrow/Home/End keys move focus within it.
 */
export function useRovingFocus(count: number, defaultIndex = 0) {
  const ref = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const stop = Math.min(Math.max(0, focused ?? defaultIndex), Math.max(0, count - 1));

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const buttons = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    if (buttons.length === 0) return;
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % buttons.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + buttons.length) % buttons.length;
    else if (e.key === "Home") next = 0;
    else next = buttons.length - 1;
    e.preventDefault();
    buttons[next].focus();
  }

  /** Props for the button at index `i`. */
  function itemProps(i: number) {
    return { tabIndex: i === stop ? 0 : -1, onFocus: () => setFocused(i) };
  }

  return { ref, onKeyDown, itemProps };
}
