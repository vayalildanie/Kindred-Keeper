"use client";

import { cn } from "@/lib/utils";
import { SCREEN_LABELS, type ScreenKey } from "./screens";

export interface BottomNavProps {
  active: ScreenKey;
  onSelect(screen: ScreenKey): void;
  onMore(): void;
}

const ITEMS: ScreenKey[] = ["core", "powers", "roll", "story"];

const itemClass =
  "flex min-h-14 flex-1 items-center justify-center text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-clan";

export function BottomNav({ active, onSelect, onMore }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map((key) => (
        <button
          key={key}
          type="button"
          aria-current={active === key ? "page" : undefined}
          onClick={() => onSelect(key)}
          className={cn(itemClass, active === key ? "text-clan-text" : "text-muted-foreground")}
        >
          {SCREEN_LABELS[key]}
        </button>
      ))}
      <button type="button" aria-haspopup="dialog" onClick={onMore} className={cn(itemClass, "text-muted-foreground")}>
        More
      </button>
    </nav>
  );
}
