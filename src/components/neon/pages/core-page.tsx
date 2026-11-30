"use client";

import { ATTRIBUTES, SKILLS } from "@/lib/sheet/names";
import type { Sheet } from "@/lib/sheet/types";
import { cycleBox } from "@/lib/rules/ratings";
import { countsFromTrack, trackFromCounts } from "@/lib/rules/vitals";
import { MiniReceipt, Receipt } from "../receipt";
import { PageHead, ReceiptsToggle, type PageProps } from "../page-parts";

const title = (key: string) => key.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const FIVE = [1, 2, 3, 4, 5];

function Stepper(props: { label: string; name: string; value: number; disabled?: boolean; onChange(next: number): void }) {
  const { label, name, value, disabled, onChange } = props;
  return (
    <div className="step">
      <button type="button" aria-label={`Lower ${name}`} disabled={disabled} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span>
        {label} <b>{value}</b>
      </span>
      <button type="button" aria-label={`Raise ${name}`} disabled={disabled} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

function Dots({ name, value, disabled, onChange }: { name: string; value: number; disabled: boolean; onChange(v: number): void }) {
  return (
    <span className="dots" role="group" aria-label={`${name}: ${value} of 5`}>
      {FIVE.map((i) => (
        <button
          key={i}
          type="button"
          className={`dot${i <= value ? " on" : ""}`}
          aria-label={i === value ? `${name} ${i}, tap to lower` : `Set ${name} to ${i}`}
          disabled={disabled}
          onClick={() => onChange(i === value ? i - 1 : i)}
        />
      ))}
    </span>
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
        <Stepper label="max" name={`${label} max`} value={t.max} disabled={locked} onChange={(m) => active.actions.setTrackMax(track, m)} />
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
          <button type="button" className="lnk" disabled={locked} onClick={() => active.actions.setTrackMax(track, t.formula)}>
            Use {t.formula}
          </button>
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

const GROUPS = (keys: readonly string[]) => [
  ["Physical", keys.slice(0, keys.length / 3)],
  ["Social", keys.slice(keys.length / 3, (2 * keys.length) / 3)],
  ["Mental", keys.slice((2 * keys.length) / 3)],
] as const;

function TraitCard(props: { title: string; note: string; group: "attributes" | "skills"; keys: readonly string[] } & PageProps & { locked: boolean }) {
  const { active, locked, group, keys, addToCommand } = props;
  const sheet: Sheet = active.sheet;
  const values = sheet[group];
  return (
    <section className="card s12">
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
                  <button type="button" className="tn" title="Add to the roll" onClick={() => addToCommand(k.replace(/_/g, " "))}>
                    {name}
                    {spec && <small>{spec.join(", ")}</small>}
                  </button>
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
  const { active, log, runCommand, receipts } = props;
  const locked = active.locked;
  const h = active.sheet.tracking.hunger;
  const [latest, ...earlier] = log.entries;

  return (
    <>
      <PageHead title="Core" sub={locked ? "Locked: trackers still change and save; dots and maximums are fixed. Tap a trait name to add it to the roll." : "Live trackers and traits. Tap to change; tap a trait name to add it to the roll."} />
      {/* Phones only (hidden by CSS on wider screens, where the side panel shows the receipts). */}
      <section className={`latest${receipts.open ? "" : " folded"}`} aria-label="Latest receipts">
        <div className="lh">
          <h3 className="h">
            <ReceiptsToggle {...receipts} />
          </h3>
        </div>
        {!receipts.open ? (
          latest && <MiniReceipt e={latest} />
        ) : latest ? (
          <>
            <Receipt e={latest} />
            {earlier.slice(0, 3).map((e) => (
              <div key={e.id}>
                <MiniReceipt e={e} />
              </div>
            ))}
          </>
        ) : (
          <div className="card">
            <p className="hint">
              try: <code>dex + stealth diff 3</code> · <code>rouse</code> · <code>help</code>
            </p>
            <p className="hint">Or tap a chip above the command bar.</p>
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
        <TraitCard {...props} locked={locked} title="Skills" note="27 skills" group="skills" keys={SKILLS} />
      </div>
    </>
  );
}
