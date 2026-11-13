"use client";

import { cn } from "@/lib/utils";

export interface ModeToggleProps {
  /** null while the character is still loading: nothing pressed, both options disabled. */
  locked: boolean | null;
  onChange(locked: boolean): void;
  size?: "sm" | "lg";
}

const OPTIONS = [
  { label: "Edit", isLocked: false },
  { label: "Play", isLocked: true },
];

export function ModeToggle({ locked, onChange, size = "sm" }: ModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Mode"
      className={cn("inline-flex rounded-lg border border-border bg-raised p-0.5", size === "lg" && "flex w-full")}
    >
      {OPTIONS.map((o) => (
        <button
          key={o.label}
          type="button"
          aria-pressed={locked === o.isLocked}
          disabled={locked === null}
          onClick={() => onChange(o.isLocked)}
          className={cn(
            "rounded-md px-4 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-clan",
            size === "sm" ? "h-8" : "min-h-11 flex-1",
            locked === o.isLocked ? "bg-clan text-clan-fg" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
