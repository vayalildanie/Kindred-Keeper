"use client";

import { useState } from "react";
import { Pips } from "@/components/sheet/pips";
import { TrackerBoxes } from "@/components/sheet/tracker-boxes";
import { HungerDrops } from "@/components/sheet/hunger-drops";
import { ATTRIBUTES, SKILLS, type DraftCharacter } from "@/lib/character/blank";
import { useCharacter } from "@/lib/character/use-character";

export interface CoreScreenProps {
  /** Starting character; the screen owns its state via useCharacter. */
  initial?: DraftCharacter;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="mb-3 font-[family-name:var(--font-display)] text-lg tracking-wide text-clan">{title}</h2>
      {children}
    </section>
  );
}

function GroupHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{children}</h3>;
}

export function CoreScreen({ initial }: CoreScreenProps) {
  const { character, setAttribute, setSkill, setHealth, setWillpower, setHunger } = useCharacter(initial);
  const [filter, setFilter] = useState("");
  const locked = character.locked;
  const q = filter.trim().toLowerCase();

  const skillGroups = Object.entries(SKILLS)
    .map(([group, names]) => [group, names.filter((n) => n.toLowerCase().includes(q))] as const)
    .filter(([, names]) => names.length > 0);

  return (
    <div className="space-y-4" data-clan={character.clan ?? undefined}>
      <Card title="Attributes">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {Object.entries(ATTRIBUTES).map(([group, names]) => (
            <div key={group}>
              <GroupHeading>{group}</GroupHeading>
              <ul className="space-y-1">
                {names.map((n) => (
                  <li key={n} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words">{n}</span>
                    <Pips
                      label={n}
                      value={character.attributes[n]}
                      disabled={locked}
                      onChange={(v) => setAttribute(n, v)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Skills">
        <input
          type="search"
          aria-label="Filter skills"
          placeholder="Filter skills"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="mb-3 w-full rounded-md border border-border bg-raised px-3 py-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--clan)]"
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {skillGroups.map(([group, names]) => (
            <div key={group}>
              <GroupHeading>{group}</GroupHeading>
              <ul className="space-y-1">
                {names.map((n) => {
                  const skill = character.skills[n];
                  return (
                    <li key={n} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 break-words">
                        {n}
                        {skill.specialty ? (
                          <span className="ml-1 text-sm text-muted-foreground">{skill.specialty}</span>
                        ) : null}
                      </span>
                      <Pips
                        label={n}
                        size="sm"
                        value={skill.value}
                        disabled={locked}
                        onChange={(v) => setSkill(n, v)}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Condition">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Health</span>
            <TrackerBoxes label="Health" boxes={character.health} disabled={locked} onChange={setHealth} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Willpower</span>
            <TrackerBoxes label="Willpower" boxes={character.willpower} disabled={locked} onChange={setWillpower} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Hunger</span>
            <HungerDrops value={character.hunger} disabled={locked} onChange={setHunger} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Humanity</span>
            <span className="font-[family-name:var(--font-display)] text-xl">{character.humanity}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
