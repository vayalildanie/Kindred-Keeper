"use client";

import { cycleBox, type Box } from "@/lib/rules/ratings";
import { cn } from "@/lib/utils";
import { useRovingFocus } from "./use-roving";

export interface TrackerBoxesProps {
  label: string;
  boxes: Box[];
  disabled?: boolean;
  onChange(next: Box[]): void;
}

const STATE_NAME: Record<Box, string> = {
  "": "empty",
  superficial: "superficial",
  aggravated: "aggravated",
};

export function TrackerBoxes({ label, boxes, disabled = false, onChange }: TrackerBoxesProps) {
  const { ref, onKeyDown, itemProps } = useRovingFocus(boxes.length);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex flex-wrap items-center gap-1"
    >
      {boxes.map((box, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled}
          {...itemProps(i)}
          aria-label={`${label} box ${i + 1}: ${STATE_NAME[box]}`}
          onClick={() => onChange(boxes.map((b, j) => (j === i ? cycleBox(b) : b)))}
          className={cn(
            "h-7 min-w-7 flex-1 basis-7 rounded-md border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--clan)] disabled:cursor-default",
            box === "" && "border-pip-empty bg-surface",
            box === "superficial" &&
              "border-[var(--clan-pip,var(--clan))] bg-[repeating-linear-gradient(135deg,var(--clan-pip,var(--clan))_0_2px,transparent_2px_6px)]",
            box === "aggravated" && "border-[var(--clan-pip,var(--clan))] bg-[var(--clan-pip,var(--clan))] [box-shadow:var(--pip-glow,none)]",
          )}
        />
      ))}
    </div>
  );
}
