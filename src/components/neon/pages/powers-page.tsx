import { useId, useState } from "react";
import { findPredatorType } from "@/lib/predators/list";
import { dropWithDot } from "@/lib/character/session-picks";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { disciplineRollName } from "@/lib/rules/aliases";
import { LIST_FOR, type ListKind } from "@/lib/powers/list";
import { missingForSheetItem, toChoose } from "@/lib/powers/qualify";
import { bloodPotencyLimits, ordinal } from "@/lib/sheet/limits";
import { DISCIPLINES, RULES, inClanDisciplines } from "@/lib/sheet/names";
import type { Clan, Discipline, Power, Rite, Sheet } from "@/lib/sheet/types";
import { AskDialog, EntryLine, type Ask } from "../power-picker";
import { Dots, PageHead, type PageProps } from "../page-parts";
import { GenerationCard } from "../generation-card";
import { DisciplineSymbol } from "../discipline-symbol";
import { Card, FileNotes, Pips } from "../read-only";

const LOCKED_HINT = "Tap a Discipline's name to add its dots to the roll.";
const UNLOCKED_HINT = "Tap the dots to change a Discipline: each new dot asks for its power. Tap a power to see its card.";

const RITE_KIND: Record<string, Exclude<ListKind, "power">> = { blood_sorcery: "ritual", oblivion: "ceremony", thin_blood_alchemy: "formula" };

/** Blood Potency effects in words, looked up from the rules table. */
function bloodPotencyEffects(bp: number): string[] {
  const row = RULES.bloodPotency[Math.min(10, Math.max(0, bp))];
  return [
    `Blood surge +${row.surge} dice`,
    `Mend ${row.mend} superficial per Rouse`,
    row.powerBonus > 0 ? `Discipline power bonus +${row.powerBonus} dice` : "No discipline power bonus",
    row.rouseReroll > 0 ? `Re-roll Rouse for powers of level ${row.rouseReroll} and below` : "No Rouse re-roll",
    `Bane severity ${row.baneSeverity}`,
  ];
}

const words = (key: string) => (key === "thin_blood_alchemy" ? "Thin-blood Alchemy" : key.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "));

/**
 * In clan, out of clan, or nothing to say: Caitiff have no in-clan Disciplines, an unknown clan or a Discipline name
 * the app doesn't know can't be judged. For thin-bloods only Thin-blood Alchemy is theirs.
 */
function clanStatus(d: Discipline, clan: Clan): "in" | "out" | null {
  if (clan.kind === "caitiff" || clan.kind === "custom" || !DISCIPLINES.includes(d.key)) return null;
  if (clan.kind === "thin-blood") return d.key === "thin_blood_alchemy" ? "in" : "out";
  return inClanDisciplines(clan).includes(d.key) ? "in" : "out";
}

/** A − or + that stays focusable at its limit, where it does nothing: `disabled` would drop the keyboard's place. */
function StepButton({ label, sign, off, onPress }: { label: string; sign: string; off: boolean; onPress(): void }) {
  return (
    <button type="button" aria-label={label} aria-disabled={off} onClick={() => !off && onPress()}>
      {sign}
    </button>
  );
}

/** Why Blood Potency can't go higher, at the top of its range; null anywhere else, and when nothing limits it. */
function atTheTop({ clan, generation, bloodPotency }: Sheet): string | null {
  if (bloodPotency !== bloodPotencyLimits({ clan, generation }).max) return null;
  if (clan.kind === "thin-blood") return "Thin-bloods stay at 0.";
  return generation === null ? null : `${bloodPotency} is the most for ${ordinal(generation)} generation.`;
}

/** "Sandman: Auspex or Obfuscate": one of these comes with the predator type. Null for none, or one the app doesn't know. */
function predatorLine(predatorType: string | null): string | null {
  const type = findPredatorType(predatorType);
  if (!type || type.disciplines.length === 0) return null;
  const last = type.disciplines[type.disciplines.length - 1];
  const others = type.disciplines.slice(0, -1).join(", ");
  return `${type.name}: ${others ? `${others} or ${last}` : last}`;
}

/** Own-words summary of what the clan and predator type mean for Disciplines (never a rule the app enforces). */
function CommonCard({ clan, predatorType }: { clan: Clan; predatorType: string | null }) {
  let lines: string[];
  if (clan.kind === "caitiff") lines = ["Caitiff have no in-clan Disciplines. Any can be learned."];
  else if (clan.kind === "thin-blood") lines = ["Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your Storyteller."];
  else if (clan.kind === "custom") lines = ["Your clan isn't one the app knows, so it can't say which Disciplines are in clan."];
  else lines = [`In clan: ${inClanDisciplines(clan).map(words).join(" · ")}`];
  const predator = predatorLine(predatorType);
  if (predator) lines.push(predator);
  return (
    <Card title="Common Disciplines" className="s8">
      {lines.map((l) => (
        <p key={l} className="clan-l">
          {l}
        </p>
      ))}
    </Card>
  );
}

function PowerLine({ p, sheet, id }: { p: Power; sheet: Sheet; id: string }) {
  const detail = `${p.pool ? ` · ${p.pool}` : ""}${p.rouse !== null ? ` · ${p.rouse} Rouse` : ""}${p.note ? ` — ${p.note}` : ""}`;
  return <EntryLine name={p.name} detail={detail} needs={missingForSheetItem(p, sheet)} id={id} />;
}

/** Powers by level (1 up), then those written without a level. */
function powerGroups(powers: Power[]): [string, Power[]][] {
  const groups: [string, Power[]][] = [];
  for (let level = 1; level <= 5; level++) {
    const at = powers.filter((p) => p.level === level);
    if (at.length > 0) groups.push([`Level ${level}`, at]);
  }
  const loose = powers.filter((p) => p.level === null);
  if (loose.length > 0) groups.push(["Level not given", loose]);
  return groups;
}

/** Everything written under a Discipline: powers by level, the method, and its rituals, ceremonies or formulae. */
function Written({ d, sheet }: { d: Discipline; sheet: Sheet }) {
  const base = useId();
  const lists: [string, Rite[]][] = [
    ["Rituals", d.rituals],
    ["Ceremonies", d.ceremonies],
    ["Formulae", d.formulae],
  ];
  return (
    <>
      {powerGroups(d.powers).map(([label, items]) => (
        <div key={label} className="lvl">
          <h4 className="sub">{label}</h4>
          <ul className="pw">
            {items.map((p, i) => (
              <PowerLine key={i} p={p} sheet={sheet} id={`${base}-p${label}-${i}`} />
            ))}
          </ul>
        </div>
      ))}
      {d.method && <p className="hint">Method: {d.method}</p>}
      {lists.map(([label, items]) =>
        items.length > 0 ? (
          <div key={label}>
            <h4 className="sub">{label}</h4>
            <ul className="pw">
              {items.map((x, i) => (
                <EntryLine
                  key={i}
                  name={x.name}
                  detail={`${x.level !== null ? ` · level ${x.level}` : ""}${x.note ? ` — ${x.note}` : ""}`}
                  needs={missingForSheetItem({ name: x.name, requires: null }, sheet)}
                  id={`${base}-${label}-${i}`}
                />
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </>
  );
}

/** "1 dot unnamed" / "N dots unnamed": dots with no power (for alchemy, no formula) named yet; null when every dot has one. */
function unnamed(d: Discipline): string | null {
  const n = d.dots - (d.key === "thin_blood_alchemy" ? d.formulae : d.powers).length;
  return n <= 0 ? null : n === 1 ? "1 dot unnamed" : `${n} dots unnamed`;
}

/** Unlocked: "1 power to choose", "1 ritual to choose" and "Add ritual" buttons. */
function Choosers({ d, sheet, spending, onAsk }: { d: Discipline; sheet: Sheet; spending: boolean; onAsk(a: Ask): void }) {
  const left = toChoose(sheet, d.key);
  const rite = RITE_KIND[d.key];
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : w === "formula" ? "e" : "s"}`;
  return (
    <div className="choosers">
      {left.powers > 0 && (
        <button type="button" className="btn ghost" onClick={() => onAsk({ mode: "pick", key: d.key, kind: "power", maxLevel: d.dots, free: false })}>
          {plural(left.powers, "power")} to choose
        </button>
      )}
      {rite && left.rites > 0 && (
        <button type="button" className="btn ghost" onClick={() => onAsk({ mode: "pick", key: d.key, kind: rite, maxLevel: d.dots, free: true })}>
          {left.rites === 1 ? `1 ${rite}` : plural(left.rites, rite).replace("ceremonys", "ceremonies")} to choose
        </button>
      )}
      {rite && (
        <button type="button" className="btn ghost" onClick={() => onAsk({ mode: "pick", key: d.key, kind: rite, maxLevel: spending ? d.dots : 5, free: false })}>
          Add {rite}
        </button>
      )}
    </div>
  );
}

/** A Discipline with dots: its name (locked, a tap adds it to the roll), lit symbol, count, pips (dots while unlocked), and what's written under it. */
function DisciplineCard(props: { d: Discipline; sheet: Sheet; locked: boolean; spending: boolean; onDots(v: number): void; onAsk(a: Ask): void; onAdd(name: string): void }) {
  const { d, sheet, locked, spending, onDots, onAsk, onAdd } = props;
  const clan = sheet.clan;
  const status = clanStatus(d, clan);
  const count = unnamed(d);
  const roll = locked ? disciplineRollName(d, sheet) : null;
  const name = roll ? (
    <button type="button" className="dadd" title="Add to the roll" onClick={() => onAdd(roll)}>
      {d.label}
    </button>
  ) : (
    d.label
  );
  return (
    <Card title={name} className="lit s4" aside={count && <span className="hint">{count}</span>}>
      <div className="dn">
        <DisciplineSymbol disc={d.key} lit />
        <b className="big">{d.dots}</b>
        {locked ? <Pips value={d.dots} /> : <Dots name={d.label} value={d.dots} disabled={false} onChange={onDots} />}
      </div>
      {!locked && status === "out" && (
        <p className="remind">
          {clan.kind === "thin-blood" ? "Not one of the thin-bloods' Disciplines" : `Not one of ${clan.label}'s Disciplines`}
        </p>
      )}
      {!locked && <Choosers d={d} sheet={sheet} spending={spending} onAsk={onAsk} />}
      <Written d={d} sheet={sheet} />
    </Card>
  );
}

/** The clan's own Disciplines, which lead the dimmed rows: none for Caitiff or a clan the app doesn't know. */
function clanOwn(clan: Clan): readonly string[] {
  if (clan.kind === "thin-blood") return ["thin_blood_alchemy"];
  if (clan.kind === "caitiff" || clan.kind === "custom") return [];
  return inClanDisciplines(clan);
}

/** Dimmed rows: the clan's own first, then A to Z by name. */
function dimOrder(ds: Discipline[], clan: Clan): Discipline[] {
  const own = clanOwn(clan);
  return [...ds].sort((a, b) => Number(!own.includes(a.key)) - Number(!own.includes(b.key)) || a.label.localeCompare(b.label));
}

/** A Discipline at 0 dots: one folded row (unlit symbol, name, empty pips); tapping it unfolds what's under it. */
/** Unlocked, the unfolded row starts with dots, so a first dot needs no text editor. */
function DimRow(props: { d: Discipline; sheet: Sheet; id: string; open: boolean; onToggle(): void; locked: boolean; onDots(v: number): void }) {
  const { d, sheet, id, open, onToggle, locked, onDots } = props;
  return (
    <div className={open ? "card drow open" : "card drow"}>
      <button type="button" className="drow-b" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <DisciplineSymbol disc={d.key} lit={false} small />
        <span className="dname">{d.label}</span>
        <Pips value={0} />
        <span className="chev" aria-hidden="true">
          ›
        </span>
      </button>
      {open && (
        <div id={id} className="drow-more">
          {!locked && <Dots name={d.label} value={0} disabled={false} onChange={onDots} />}
          <p className="hint">0 dots, not learned yet.</p>
          <Written d={d} sheet={sheet} />
        </div>
      )}
    </div>
  );
}

/**
 * A dot tap (1.05 part B). Raising asks for the power that comes with it, then (Blood Sorcery, Oblivion, Thin-blood
 * Alchemy) a free rite. Lowering takes this session's newest pick with it, or asks which to drop when more remain
 * than dots.
 */
function dotTap(active: ActiveSheet, d: Discipline, v: number): Ask | null {
  const rite = RITE_KIND[d.key];
  if (v > d.dots) {
    active.actions.setDisciplineDots(d.key, v);
    const riteAsk: Ask | undefined = rite ? { mode: "pick", key: d.key, kind: rite, maxLevel: v, free: true } : undefined;
    if (d.key === "thin_blood_alchemy") return riteAsk ?? null;
    return { mode: "pick", key: d.key, kind: "power", maxLevel: v, free: false, then: riteAsk };
  }
  const drop = dropWithDot(active, d.key);
  const list = LIST_FOR[d.key];
  const remove = [
    ...(drop?.powers.length ? [{ list: "powers" as const, names: drop.powers }] : []),
    ...(list && drop?.rites.length ? [{ list, names: drop.rites }] : []),
  ];
  if (remove.length) active.actions.editDiscipline(d.key, { dots: v, remove });
  else active.actions.setDisciplineDots(d.key, v);
  const powersLeft = d.powers.length - (drop?.powers.length ?? 0);
  const ritesLeft = list ? d[list].length - (drop?.rites.length ?? 0) : 0;
  const riteAsk: Ask | undefined = list && ritesLeft > v ? { mode: "drop", key: d.key, list } : undefined;
  if (d.key !== "thin_blood_alchemy" && powersLeft > v) return { mode: "drop", key: d.key, list: "powers", then: riteAsk };
  return riteAsk ?? null;
}

export function PowersPage({ active, addToCommand }: PageProps) {
  const { sheet, warnings, locked } = active;
  const limits = bloodPotencyLimits(sheet);
  const top = locked ? null : atTheTop(sheet);
  const [ask, setAsk] = useState<Ask | null>(null);
  const onDots = (d: Discipline, v: number) => setAsk(dotTap(active, d, v));
  const baseId = useId();
  // Each dimmed row folds on its own; all start folded on every visit (nothing is remembered).
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const lit = sheet.disciplines.filter((d) => d.dots > 0);
  const dim = dimOrder(
    sheet.disciplines.filter((d) => d.dots === 0),
    sheet.clan,
  );
  return (
    <>
      <PageHead title="Powers" sub={locked ? LOCKED_HINT : UNLOCKED_HINT} locked={locked} />
      <div className="grid">
        <CommonCard clan={sheet.clan} predatorType={sheet.predatorType} />
        <Card
          title="Blood Potency"
          className="neon s4 tall"
          aside={
            !locked && (
              <div className="step">
                <StepButton label="Lower Blood Potency" sign="−" off={sheet.bloodPotency <= limits.min} onPress={() => active.actions.setBloodPotency(sheet.bloodPotency - 1)} />
                <StepButton label="Raise Blood Potency" sign="+" off={sheet.bloodPotency >= limits.max} onPress={() => active.actions.setBloodPotency(sheet.bloodPotency + 1)} />
              </div>
            )
          }
        >
          <b className="huge" style={{ display: "block", marginTop: 14 }}>
            {sheet.bloodPotency}
          </b>
          {top && <p className="hint">{top}</p>}
          <ul className="fxl">
            {bloodPotencyEffects(sheet.bloodPotency).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Card>
        <GenerationCard active={active} />
        {lit.map((d) => (
          <DisciplineCard key={d.key} d={d} sheet={sheet} locked={locked} spending={active.spending !== null} onDots={(v) => onDots(d, v)} onAsk={setAsk} onAdd={addToCommand} />
        ))}
        {lit.length === 0 && (
          <Card title="Disciplines" className="s8">
            <p className="none">No Discipline has dots yet.</p>
          </Card>
        )}
        {dim.length > 0 && <h3 className="sect">Not learned yet · {dim.length}</h3>}
        {dim.map((d) => (
          <DimRow
            key={d.key}
            d={d}
            sheet={sheet}
            id={`${baseId}-${d.key}`}
            open={open.has(d.key)}
            onToggle={() => toggle(d.key)}
            locked={locked}
            onDots={(v) => onDots(d, v)}
          />
        ))}
        <FileNotes warnings={warnings} />
      </div>
      {ask && !locked && <AskDialog ask={ask} active={active} onDone={setAsk} />}
    </>
  );
}
