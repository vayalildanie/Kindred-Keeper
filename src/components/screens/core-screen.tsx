"use client";

import { useState } from "react";
import { Pips } from "@/components/sheet/pips";
import { TrackerBoxes } from "@/components/sheet/tracker-boxes";
import { HungerDrops } from "@/components/sheet/hunger-drops";
import type { CharacterActions } from "@/lib/character/use-active-character";
import { healthTrack, specialtiesFor, willpowerTrack } from "@/lib/progeny/document";
import { ATTRIBUTE_IDS, SKILL_IDS, labelFor, type TraitGroups } from "@/lib/progeny/labels";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";

export interface CoreScreenProps {
  doc: ProgenyDocument;
  locked: boolean;
  actions: CharacterActions;
}

interface Trait {
  id: string;
  label: string;
}

/** [groupLabel, traits] per group, labels resolved for this document. */
function labelled(doc: ProgenyDocument, prefix: string, groups: TraitGroups): (readonly [string, Trait[]])[] {
  return Object.entries(groups).map(
    ([group, ids]: [string, readonly string[]]) =>
      [labelFor(doc, `groups.${group}`), ids.map((id) => ({ id, label: labelFor(doc, `${prefix}.${id}`) }))] as const,
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="mb-3 font-[family-name:var(--font-display)] text-lg tracking-wide text-clan-text">{title}</h2>
      {children}
    </section>
  );
}

function GroupHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">{children}</h3>;
}

export function CoreScreen({ doc, locked, actions }: CoreScreenProps) {
  const { setAttribute, setSkill, setHealth, setWillpower, setHunger } = actions;
  const [filter, setFilter] = useState("");
  const q = filter.trim().toLowerCase();

  const attributeGroups = labelled(doc, "attributes", ATTRIBUTE_IDS);
  const skillGroups = labelled(doc, "skills", SKILL_IDS)
    .map(([group, traits]) => [group, traits.filter((t) => t.label.toLowerCase().includes(q))] as const)
    .filter(([, traits]) => traits.length > 0);

  return (
    <div className="space-y-4">
      <Card title={labelFor(doc, "core.attributes")}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {attributeGroups.map(([group, traits]) => (
            <div key={group}>
              <GroupHeading>{group}</GroupHeading>
              <ul className="space-y-1">
                {traits.map(({ id, label }) => (
                  <li key={id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words">{label}</span>
                    <Pips
                      label={label}
                      value={doc.attributes?.[id] ?? 0}
                      disabled={locked}
                      onChange={(v) => setAttribute(id, v)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card title={labelFor(doc, "core.skills")}>
        <input
          type="search"
          aria-label="Filter skills"
          placeholder="Filter skills"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="mb-3 w-full rounded-md border border-border bg-raised px-3 py-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--clan)]"
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {skillGroups.map(([group, traits]) => (
            <div key={group}>
              <GroupHeading>{group}</GroupHeading>
              <ul className="space-y-1">
                {traits.map(({ id, label }) => {
                  const specialties = specialtiesFor(doc, id);
                  return (
                    <li key={id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 break-words">
                        {label}
                        {specialties.length > 0 ? (
                          <span className="ml-1 text-sm text-muted-foreground">{specialties.join(", ")}</span>
                        ) : null}
                      </span>
                      <Pips
                        label={label}
                        size="sm"
                        value={doc.skills?.[id] ?? 0}
                        disabled={locked}
                        onChange={(v) => setSkill(id, v)}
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
            <span>{labelFor(doc, "vitals.health")}</span>
            <TrackerBoxes label="Health" boxes={healthTrack(doc)} disabled={locked} onChange={setHealth} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{labelFor(doc, "vitals.willpower")}</span>
            <TrackerBoxes label="Willpower" boxes={willpowerTrack(doc)} disabled={locked} onChange={setWillpower} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{labelFor(doc, "vitals.hunger")}</span>
            <HungerDrops value={doc.ephemeral?.hunger ?? 0} disabled={locked} onChange={setHunger} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>{labelFor(doc, "vitals.humanity")}</span>
            <span className="font-[family-name:var(--font-display)] text-xl">{doc.humanity ?? 0}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
