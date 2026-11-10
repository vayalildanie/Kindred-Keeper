"use client";

import { cn } from "@/lib/utils";
import { SCREEN_LABELS, TOP_TABS, type ScreenKey } from "./screens";

export interface TopTabsProps {
  active: ScreenKey;
  onSelect(screen: ScreenKey): void;
}

/** Desktop section navigation (ruling R14: a nav landmark with aria-current, like BottomNav). */
export function TopTabs({ active, onSelect }: TopTabsProps) {
  return (
    <nav aria-label="Sheet sections" className="flex items-center gap-1">
      {TOP_TABS.map((key) => (
        <button
          key={key}
          type="button"
          aria-current={active === key ? "page" : undefined}
          onClick={() => onSelect(key)}
          className={cn(
            "h-8 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-clan lg:px-3",
            active === key ? "bg-raised text-clan-text" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {SCREEN_LABELS[key]}
        </button>
      ))}
    </nav>
  );
}
