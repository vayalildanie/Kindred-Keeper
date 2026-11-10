"use client";

import { cn } from "@/lib/utils";
import { SCREEN_LABELS, TOP_TABS, type ScreenKey } from "./screens";

export interface TopTabsProps {
  active: ScreenKey;
  onSelect(screen: ScreenKey): void;
}

export function TopTabs({ active, onSelect }: TopTabsProps) {
  return (
    <div role="tablist" aria-label="Sheet sections" className="flex items-center gap-1">
      {TOP_TABS.map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={`tab-${key}`}
          aria-selected={active === key}
          aria-controls="screen-panel"
          onClick={() => onSelect(key)}
          className={cn(
            "h-8 rounded-md px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-clan",
            active === key ? "bg-raised text-clan" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {SCREEN_LABELS[key]}
        </button>
      ))}
    </div>
  );
}
