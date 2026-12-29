"use client";

import { useState } from "react";
import { ATTRIBUTES, SKILLS } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";
import { ATTRIBUTE_ALIASES, SKILL_ALIASES, type TraitAliasEntry } from "@/lib/rules/aliases";
import { cycleBox } from "@/lib/rules/ratings";
import { countsFromTrack, trackFromCounts } from "@/lib/rules/vitals";
import { DiceKey } from "../dice-key";
import { FoldCard } from "../fold-card";
import { FileNotes } from "../read-only";
import { MiniReceipt } from "../receipt";
import { ReceiptList } from "../receipt-list";
import { Dots, PageHead, ReceiptsToggle, type PageProps } from "../page-parts";
import { SpecialtyPicker } from "../specialty-picker";
import { usePress } from "../use-press";

const title = (key: string) => key.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const FIVE = [1, 2, 3, 4, 5];

/** A value between − and +; `fixed` shows the value alone (1.13: the maximums while locked). */
function Stepper(props: { label: string; name: string; value: number; fixed?: boolean; onChange(next: number): void }) {
  const { label, name, value, fixed, onChange } = props;
  const shown = (
    <span>
      {label} <b>{value}</b>
    </span>
  );
  if (fixed) return <div className="step">{shown}</div>;
  return (
    <div className="step">
      <button type="button" aria-label={`Lower ${name}`} onClick={() => onChange(value - 1)}>
        −
      </button>
      {shown}
      <button type="button" aria-label={`Raise ${name}`} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

function TrackCard({ track, label, active, locked }: { track: "health" | "willpower"; label: string; active: PageProps["active"]; locked: boolean }) {
  const t = active.sheet.tracking[track];
  const boxes = trackFromCounts(t.max, t);
  const damage = t.superficial + t.aggravated;
  const cycle = (i: number) => {
    const next = boxes.slice();
    next[i] = cycleBox(next[i]);
    active.actions.setTrack(track, countsFromTrack(next));
  };
  return (
    <section className="card s8">
      <div className="ch">
        <h3 className="h">{label}</h3>
        {damage >= t.max && <span className="tag ooc">Impaired</span>}
        <Stepper label="max" name={`${label} max`} value={t.max} fixed={locked} onChange={(m) => active.actions.setTrackMax(track, m)} />
      </div>
      <div className="trow">
        <div className="num">
          <b className="big">{damage}</b>
          <span>
            damage
            <br />
            {t.superficial} sup · {t.aggravated} agg
          </span>
        </div>
        <div className="bxs" role="group" aria-label={`${label} boxes`}>
          {boxes.map((b, i) => {
            const state = b === "aggravated" ? "aggravated" : b === "superficial" ? "superficial" : "empty";
            return (
              <button
                key={i}
                type="button"
                className={`bx ${b === "aggravated" ? "agg" : b === "superficial" ? "sup" : ""}`}
                aria-label={`${label} box ${i + 1}: ${state}. Tap to cycle`}
                onClick={() => cycle(i)}
              >
                {b === "aggravated" ? "✕" : ""}
              </button>
            );
          })}
        </div>
      </div>
      {t.formula !== t.max && (
        <p className="fx">
          Formula says {t.formula}.{" "}
          {!locked && (
            <button type="button" className="lnk" onClick={() => active.actions.setTrackMax(track, t.formula)}>
              Use {t.formula}
            </button>
          )}
        </p>
      )}
    </section>
  );
}

function HumanityCard({ active }: { active: PageProps["active"] }) {
  const { rating: r, stains: s } = active.sheet.tracking.humanity;
  const tap = (i: number) => {
    if (i < r) active.actions.setHumanity(i + 1 === r ? i : i + 1);
    else active.actions.setStains(i === 10 - s ? s - 1 : 10 - i);
  };
  return (
    <section className="card s12">
      <div className="ch">
        <h3 className="h">Humanity</h3>
        <div className="steps">
          <Stepper label="rating" name="Humanity" value={r} onChange={active.actions.setHumanity} />
          <Stepper label="stains" name="stains" value={s} onChange={active.actions.setStains} />
        </div>
      </div>
      <div className="hrow">
        <div className="num">
          <b className="big">{r}</b>
          <span>
            humanity
            <br />
            {s} stain{s === 1 ? "" : "s"}
          </span>
        </div>
        <div className="hbs" role="group" aria-label={`Humanity ${r}, stains ${s}`}>
          {Array.from({ length: 10 }, (_, i) => {
            const k = i < r ? "hum" : i >= 10 - s ? "stn" : "";
            return (
              <button
                key={i}
                type="button"
                className={`hb ${k}`}
                aria-label={`Humanity box ${i + 1}: ${k === "hum" ? "humanity" : k === "stn" ? "stain" : "empty"}`}
                onClick={() => tap(i)}
              />
            );
          })}
        </div>
      </div>
      <p className="fx">Tap a lit box to set the rating. Tap an empty box to add stains; they fill from the right end.</p>
    </section>
  );
}

const GROUPS = <T,>(items: readonly T[]) => [
  ["Physical", items.slice(0, items.length / 3)],
  ["Social", items.slice(items.length / 3, (2 * items.length) / 3)],
  ["Mental", items.slice((2 * items.length) / 3)],
] as const;

function ShortcutsCard() {
  return (
    <FoldCard title="Command Shortcuts" hint="for typing inside (pool)" storageKey="kk.shortcuts" className="s12 akey">
      <div className="akey-block">
        <p className="hint">
          <b>Attributes</b> use their first 3 letters as aliases and stay as typed (<kbd>Tab</kbd> can still expand them).
        </p>
        <div className="akey-cols">
          {GROUPS(ATTRIBUTE_ALIASES).map(([g, list]) => (
            <div key={g}>
              <h4 className="sub">{g}</h4>
              <ul className="akey-list">
                {list.map((entry: TraitAliasEntry) => (
                  <li key={entry.key}>
                    <code>{entry.alias}</code>
                    <span>{entry.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="akey-block">
        <p className="hint">
          <b>Skills</b> auto-complete to their full name when followed by <code>,</code>, <code>)</code>, or space (3 letters, or 4 letters where marked: <code>inti</code>, <code>perf</code>, <code>pers</code>, <code>stre</code>).
        </p>
        <div className="akey-cols">
          {GROUPS(SKILL_ALIASES).map(([g, list]) => (
            <div key={g}>
              <h4 className="sub">{g}</h4>
              <ul className="akey-list">
                {list.map((entry: TraitAliasEntry) => (
                  <li key={entry.key}>
                    <code>{entry.alias}</code>
                    <span>{entry.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="hint akey-disc">
        <b>Disciplines</b> are never auto-completed and must be typed out explicitly (e.g. <code>dominate</code>, <code>blood sorcery</code>), or tap a Discipline&apos;s name on Powers.
      </p>
      <p className="hint akey-disc">
        <b>Advantages</b> add their dots and <b>flaws</b> subtract theirs. Type the name without anything in brackets (Prey Exclusion (Mortals) is <code>prey exclusion</code>), or tap it on Story.
      </p>
    </FoldCard>
  );
}

/** A trait's name. Locked, a click adds it to the roll; with `onEdit`, a double-click or a hold opens its specialties. */
function TraitName({ id, name, spec, onAdd, onEdit }: { id: string; name: string; spec?: string[]; onAdd(): void; onEdit?: () => void }) {
  const press = usePress(() => onEdit?.());
  const how = onEdit
    ? ({ ...press, className: "tn edit", title: "Double-click or hold to edit specialties", "aria-haspopup": "dialog" } as const)
    : { onClick: onAdd, className: "tn", title: "Add to the roll" };
  return (
    <button type="button" id={id} {...how}>
      {name}
      {spec && <small>{spec.join(", ")}</small>}
    </button>
  );
}

const traitId = (key: string) => `trait-${key}`;

function TraitCard(
  props: { title: string; note: string; group: "attributes" | "skills"; keys: readonly string[]; onEdit?(key: string): void } & PageProps & { locked: boolean },
) {
  const { active, locked, group, keys, addToCommand, onEdit } = props;
  const sheet: Sheet = active.sheet;
  const values = sheet[group];
  return (
    <section className="card s12 traits">
      <div className="ch">
        <h3 className="h">{props.title}</h3>
        <span className="hint">{props.note}</span>
      </div>
      <div className="cols">
        {GROUPS(keys).map(([g, list]) => (
          <div key={g}>
            <h4 className="sub">{g}</h4>
            {list.map((k) => {
              const name = title(k);
              const spec = sheet.specialties[k];
              return (
                <div key={k} className="tr">
                  <TraitName
                    id={traitId(k)}
                    name={name}
                    spec={spec}
                    onAdd={() => addToCommand(k.replace(/_/g, " "))}
                    onEdit={onEdit && (() => onEdit(k))}
                  />
                  <Dots name={name} value={values[k]} disabled={locked} onChange={(v) => active.actions.setTrait(group, k, v)} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

export function CorePage(props: PageProps) {
  const { active, log, runCommand, receipts, focus } = props;
  const locked = active.locked;
  const [skill, setSkill] = useState<string | null>(null);
  const h = active.sheet.tracking.hunger;
  const latest = log.entries[0];

  return (
    <>
      <PageHead title="Core" sub={locked ? "Locked: trackers still change and save; dots and maximums are fixed. Tap a trait name to add it to the roll." : "Unlocked: tap to change dots, maximums and trackers. Double-click or hold a skill to edit its specialties. Lock to roll."} />
      {/* Phones only (hidden by CSS on wider screens, where the side panel shows the receipts). */}
      <section className={`latest${receipts.open ? "" : " folded"}`} aria-label="Latest receipts">
        <div className="lh">
          <h3 className="h">
            <ReceiptsToggle {...receipts} />
          </h3>
        </div>
        {receipts.hidden ? null : !receipts.open ? (
          latest && <MiniReceipt e={latest} />
        ) : latest || log.notice ? (
          <ReceiptList entries={log.entries} focus={focus} limit={4} notice={log.notice} />
        ) : (
          <div className="card">
            <p className="hint">
              try: <code>(dex, stealth) diff 3</code> · <code>bs</code> · <code>rouse</code> · <code>help</code>
            </p>
            <p className="hint">Or tap a chip above the command bar.</p>
            <DiceKey symbols={props.diceSymbols} />
          </div>
        )}
      </section>
      <div className="grid">
        <section className="card neon s4 tall hun">
          <h3 className="h">Hunger</h3>
          <div className="hn">
            <b className="huge">{h}</b>
            <span>
              of 5<br />
              tap a bar to set
            </span>
          </div>
          <div className="hgs" role="group" aria-label={`Hunger bars: ${h} of 5`}>
            {FIVE.map((i) => (
              <button
                key={i}
                type="button"
                className={`hg${i <= h ? " on" : ""}`}
                aria-label={i === h ? `Hunger ${i}, tap to lower` : `Set Hunger to ${i}`}
                onClick={() => active.actions.setHunger(i === h ? i - 1 : i)}
              />
            ))}
          </div>
          <div className="acts">
            <button type="button" className="btn" onClick={() => runCommand("rouse")}>
              Rouse
            </button>
            <button type="button" className="btn ghost" onClick={() => runCommand("feed")}>
              Feed −1
            </button>
          </div>
        </section>
        <TrackCard track="health" label="Health" active={active} locked={locked} />
        <TrackCard track="willpower" label="Willpower" active={active} locked={locked} />
        <HumanityCard active={active} />
        <TraitCard {...props} locked={locked} title="Attributes" note="9 attributes" group="attributes" keys={ATTRIBUTES} />
        <TraitCard {...props} locked={locked} title="Skills" note="27 skills" group="skills" keys={SKILLS} onEdit={locked ? undefined : setSkill} />
        <FileNotes warnings={active.warnings} />
        <ShortcutsCard />
      </div>
      {!locked && skill !== null && (
        <SpecialtyPicker
          key={skill}
          skill={skill}
          active={active}
          onClose={() => {
            setSkill(null);
            document.getElementById(traitId(skill))?.focus();
          }}
        />
      )}
    </>
  );
}
