"use client";

import { useState } from "react";
import { RollPanel } from "@/components/dice/roll-panel";
import { CoreScreen } from "@/components/screens/core-screen";
import { RollScreen } from "@/components/screens/roll-screen";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCharacter } from "@/lib/character/use-character";
import { BottomNav } from "./bottom-nav";
import { ModeToggle } from "./mode-toggle";
import { SCREEN_LABELS, type ScreenKey } from "./screens";
import { TopTabs } from "./top-tabs";

const DEFAULT_POOL = 5;

export function AppShell() {
  const { character, ...actions } = useCharacter();
  const [screen, setScreen] = useState<ScreenKey>("core");
  const [rollOpen, setRollOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  function selectFromMore(key: ScreenKey) {
    setScreen(key);
    setMoreOpen(false);
  }

  const displayName = character.name || "Unnamed character";

  return (
    <div data-clan={character.clan ?? undefined} className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-border bg-surface px-4">
        <span className="font-[family-name:var(--font-display)] text-xl tracking-wide text-clan">KindredKeeper</span>
        <div className="hidden flex-1 items-center gap-4 md:flex">
          <button
            type="button"
            className="h-8 rounded-md border border-border bg-raised px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-clan"
          >
            {displayName}
          </button>
          <TopTabs active={screen} onSelect={setScreen} />
          <div className="ml-auto flex items-center gap-3">
            <ModeToggle locked={character.locked} onChange={actions.setLocked} />
            <button
              type="button"
              onClick={() => setRollOpen(true)}
              className="h-8 rounded-md bg-clan px-4 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-foreground"
            >
              Roll
            </button>
          </div>
        </div>
        <span className="ml-auto truncate text-sm text-muted-foreground md:hidden">{displayName}</span>
      </header>

      <main id="screen-panel" className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 md:pb-6">
        {screen === "core" && <CoreScreen character={character} actions={actions} />}
        {screen === "roll" && <RollScreen character={character} />}
        {screen !== "core" && screen !== "roll" && (
          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="mb-2 font-[family-name:var(--font-display)] text-lg text-clan">{SCREEN_LABELS[screen]}</h2>
            <p className="text-muted-foreground">Coming in week 2</p>
          </section>
        )}
      </main>

      <BottomNav active={screen} onSelect={setScreen} onMore={() => setMoreOpen(true)} />

      <Sheet open={rollOpen} onOpenChange={setRollOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Roll</SheetTitle>
            <SheetDescription>Roll dice for the current Hunger.</SheetDescription>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-4">
            <RollPanel initialPool={DEFAULT_POOL} hunger={character.hunger} />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
            <SheetDescription>Mode and other sections.</SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-4">
            <ModeToggle locked={character.locked} onChange={actions.setLocked} size="lg" />
            {(["advance", "combat"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectFromMore(key)}
                className="flex min-h-11 w-full items-center rounded-lg border border-border bg-raised px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-clan"
              >
                {SCREEN_LABELS[key]}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
