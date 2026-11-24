"use client";

import { Droplet } from "lucide-react";
import { clickRating } from "@/lib/rules/ratings";
import { cn } from "@/lib/utils";
import { useRovingFocus } from "./use-roving";

export interface HungerDropsProps {
  value: number;
  disabled?: boolean;
  onChange(next: number): void;
}

const MAX = 5;

export function HungerDrops({ value, disabled = false, onChange }: HungerDropsProps) {
  const { ref, onKeyDown, itemProps } = useRovingFocus(MAX, value - 1);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={`Hunger ${value} of ${MAX}`}
      onKeyDown={onKeyDown}
      className="inline-flex items-center"
    >
      {Array.from({ length: MAX }, (_, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled}
          {...itemProps(i)}
          aria-label={`Set Hunger to ${i + 1}`}
          onClick={() => onChange(clickRating(value, i))}
          className="flex size-8 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[var(--clan)] disabled:cursor-default"
        >
          <Droplet
            aria-hidden="true"
            className={cn(
              "size-6 transition-colors",
              i < value
                ? "fill-[var(--clan-pip,var(--clan))] text-[var(--clan-pip,var(--clan))]"
                : "fill-transparent text-pip-empty",
            )}
          />
        </button>
      ))}
    </div>
  );
}
