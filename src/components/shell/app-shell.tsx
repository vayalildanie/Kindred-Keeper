"use client";

import { useEffect, useState } from "react";
import { UsersIcon } from "lucide-react";
import { RollPanel } from "@/components/dice/roll-panel";
import { CoreScreen } from "@/components/screens/core-screen";
import { RollScreen } from "@/components/screens/roll-screen";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useActiveCharacter } from "@/lib/character/use-active-character";
import { CLAN_ACCENTS, styleOf, type ClanKey } from "@/lib/clans";
import { clanKey } from "@/lib/progeny/defaults";
import { BottomNav } from "./bottom-nav";
import { CharactersSheet } from "./characters-sheet";
import { ModeToggle } from "./mode-toggle";
import { SCREEN_LABELS, type ScreenKey } from "./screens";
import { TopTabs } from "./top-tabs";
import { useDocumentClan } from "./use-document-clan";

const DEFAULT_POOL = 5;
/** Matches Tailwind's `md` breakpoint, where TopTabs replace BottomNav. */
const DESKTOP_QUERY = "(min-width: 768px)";

function clanOf(clan: string | undefined): ClanKey | null {
  const key = clanKey(clan ?? "");
  return Object.hasOwn(CLAN_ACCENTS, key) ? (key as ClanKey) : null;
}

export function AppShell() {
  // null on the server and during hydration; the stored character arrives on the client.
  const active = useActiveCharacter();
  const doc = active?.doc ?? null;
  const locked = active?.locked ?? null;
  const setLocked = (next: boolean) => active?.actions.setLocked(next);
  const [screen, setScreen] = useState<ScreenKey>("core");
  const [rollOpen, setRollOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [charactersOpen, setCharactersOpen] = useState(false);

  const clan = clanOf(doc?.clan);
  const style = doc === null ? undefined : styleOf(doc.theme);
  useDocumentClan(clan, style);

  // "Roll" is a phone-only screen; on desktop it is a sheet. Fall back to Core when
  // the viewport grows past the breakpoint so a top tab is always active.
  useEffect(() => {
    const mql = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e: { matches: boolean }) => {
      if (e.matches) setScreen((s) => (s === "roll" ? "core" : s));
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  function selectFromMore(key: ScreenKey) {
    setScreen(key);
    setMoreOpen(false);
  }

  function charactersFromMore() {
    setMoreOpen(false);
    setCharactersOpen(true);
  }

  const displayName = doc === null ? "" : doc.name || "Unnamed character";

  return (
    <div data-clan={clan ?? undefined} data-style={clan ? style : undefined} className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-border bg-surface px-4 md:gap-3 lg:gap-4">
        <h1 className="shrink-0 font-[family-name:var(--font-display)] text-xl tracking-wide text-clan-text">KindredKeeper</h1>
        <div className="hidden min-w-0 flex-1 items-center gap-3 md:flex lg:gap-4">
          {/* Icon-only between md and lg, where the tabs need the room; the name joins it at lg. */}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setCharactersOpen(true)}
            className="inline-flex h-8 min-w-8 max-w-56 shrink-0 items-center justify-center gap-2 rounded-md border border-border bg-raised px-2 text-sm outline-none hover:text-clan-text focus-visible:ring-2 focus-visible:ring-clan lg:min-w-0 lg:shrink lg:px-3"
          >
            <UsersIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Characters</span>
            <span className="hidden truncate lg:inline">{displayName}</span>
          </button>
          <TopTabs active={screen} onSelect={setScreen} />
          <div className="ml-auto flex shrink-0 items-center gap-2 lg:gap-3">
            <ModeToggle locked={locked} onChange={setLocked} />
            <button
              type="button"
              onClick={() => setRollOpen(true)}
              className="h-8 rounded-md bg-clan px-4 text-sm font-medium text-clan-fg outline-none focus-visible:ring-2 focus-visible:ring-foreground"
            >
              Roll
            </button>
          </div>
        </div>
        <span className="ml-auto truncate text-sm text-muted-foreground md:hidden">{displayName}</span>
      </header>

      {/* Always mounted so screen readers announce the text when it appears. */}
      <p
        role="status"
        className="border-b border-border bg-raised px-4 py-2 text-center text-sm text-foreground empty:border-0 empty:p-0"
      >
        {active?.saveState === "unsaved" ? "Not saved — storage unavailable" : null}
      </p>

      <main id="screen-panel" className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 md:pb-6">
        {active !== null && screen === "core" && (
          <CoreScreen doc={active.doc} locked={active.locked} actions={active.actions} />
        )}
        {doc !== null && screen === "roll" && <RollScreen doc={doc} />}
        {screen !== "core" && screen !== "roll" && (
          <section className="rounded-lg border border-border bg-surface p-6">
            <h2 className="mb-2 font-[family-name:var(--font-display)] text-lg text-clan-text">{SCREEN_LABELS[screen]}</h2>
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
            {doc !== null && <RollPanel initialPool={DEFAULT_POOL} hunger={doc.ephemeral?.hunger ?? 0} />}
          </div>
        </SheetContent>
      </Sheet>

      <CharactersSheet open={charactersOpen} onOpenChange={setCharactersOpen} active={active} />

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
            <SheetDescription>Mode, characters and other sections.</SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-4">
            <ModeToggle locked={locked} onChange={setLocked} size="lg" />
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={charactersFromMore}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-border bg-raised px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-clan"
            >
              <UsersIcon aria-hidden className="size-4 text-muted-foreground" />
              Characters
            </button>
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
