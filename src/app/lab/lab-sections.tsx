"use client";

import { useState } from "react";
import { RollPanel } from "@/components/dice/roll-panel";
import { HungerDrops } from "@/components/sheet/hunger-drops";
import { Pips } from "@/components/sheet/pips";
import { TrackerBoxes } from "@/components/sheet/tracker-boxes";
import { useDocumentClan } from "@/components/shell/use-document-clan";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CLAN_ACCENTS, type ClanKey } from "@/lib/clans";
import type { Box } from "@/lib/rules/ratings";

const LONG_LABEL = "Persuasion (Seduction, Fast Talk)";

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="space-y-3 rounded-xl border bg-surface p-4">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function LabSections() {
  const [strength, setStrength] = useState(3);
  const [persuasion, setPersuasion] = useState(2);
  const [small, setSmall] = useState(1);
  const [health, setHealth] = useState<Box[]>(["", "superficial", "aggravated", "", ""]);
  const [hunger, setHunger] = useState(2);
  const [clan, setClan] = useState<ClanKey>("tremere");
  const [sheetOpen, setSheetOpen] = useState(false);
  useDocumentClan(clan);

  return (
    <div data-clan={clan} className="space-y-8">
      <Section title="Clan accent">
        <select
          aria-label="Clan"
          value={clan}
          onChange={(e) => setClan(e.target.value as ClanKey)}
          className="h-10 w-full rounded-md border bg-raised px-2"
        >
          {Object.keys(CLAN_ACCENTS).map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="min-h-11 rounded-md bg-clan px-4 text-sm font-medium text-clan-fg"
        >
          Open sheet
        </button>
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Portalled sheet</SheetTitle>
              <SheetDescription>Inherits the clan from the document element.</SheetDescription>
            </SheetHeader>
            <p data-testid="sheet-clan-sample" className="px-4 text-clan-text">
              Clan colour
            </p>
          </SheetContent>
        </Sheet>
      </Section>
      <Section title="Pips">
        <div className="flex items-center justify-between gap-3">
          <span>Strength</span>
          <Pips label="Strength" value={strength} onChange={setStrength} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 break-words">{LONG_LABEL}</span>
          <Pips label={LONG_LABEL} value={persuasion} onChange={setPersuasion} size="sm" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>Disabled</span>
          <Pips label="Locked" value={small} disabled onChange={setSmall} />
        </div>
      </Section>
      <Section title="Tracker boxes">
        <TrackerBoxes label="Health" boxes={health} onChange={setHealth} />
      </Section>
      <Section title="Hunger drops">
        <HungerDrops value={hunger} onChange={setHunger} />
      </Section>
      <Section title="Dice" id="dice">
        <RollPanel initialPool={8} hunger={2} traits={["Strength", "Brawl"]} />
      </Section>
    </div>
  );
}
