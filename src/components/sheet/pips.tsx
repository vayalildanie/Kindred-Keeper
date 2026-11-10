"use client";

import { clickRating } from "@/lib/rules/ratings";
import { cn } from "@/lib/utils";
import { useRovingFocus } from "./use-roving";

export interface PipsProps {
  label: string;
  value: number;
  max?: number;
  size?: "md" | "sm";
  disabled?: boolean;
  onChange(next: number): void;
}

export function Pips({ label, value, max = 5, size = "md", disabled = false, onChange }: PipsProps) {
  const { ref, onKeyDown } = useRovingFocus();
  return (
    <div
      ref={ref}
      role="group"
      aria-label={`${label} ${value} of ${max}`}
      onKeyDown={onKeyDown}
      className="inline-flex items-center"
    >
      {Array.from({ length: max }, (_, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled}
          aria-label={`Set ${label} to ${i + 1}`}
          onClick={() => onChange(clickRating(value, i))}
          className={cn(
            "group flex h-6 items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60",
            size === "md" ? "min-w-6 px-[3px]" : "min-w-6 px-1",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "block h-2 rounded-[3px] transition-colors",
              size === "md" ? "w-4" : "w-3",
              i < value ? "bg-[var(--accent)]" : "bg-pip-empty",
            )}
          />
        </button>
      ))}
    </div>
  );
}
