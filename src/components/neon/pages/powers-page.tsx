import { useId, useState } from "react";
import { DISCIPLINES, RULES, inClanDisciplines } from "@/lib/sheet/names";
import type { Clan, Discipline, Power, Rite } from "@/lib/sheet/types";
import { Dots, EDIT_HINT, PageHead, type PageProps } from "../page-parts";
import { DisciplineSymbol } from "../discipline-symbol";
import { Card, FileNotes, Pips } from "../read-only";

const UNLOCKED_HINT = "Tap the dots to change a Discipline. Powers and rituals: Export, edit in a text editor, Import.";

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

/** Own-words summary of what the clan means for Disciplines (never a rule the app enforces). */
function ClanCard({ clan }: { clan: Clan }) {
  let lines: string[];
  if (clan.kind === "caitiff") lines = ["Caitiff have no in-clan Disciplines. Any can be learned."];
  else if (clan.kind === "thin-blood") lines = ["Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your Storyteller."];
  else if (clan.kind === "custom") lines = ["Your clan isn't one the app knows, so it can't say which Disciplines are in clan."];
  else lines = [`In clan: ${inClanDisciplines(clan).map(words).join(" · ")}. Any other Discipline is allowed.`];
  return (
    <Card title="Clan Disciplines" className="s8">
      {lines.map((l) => (
        <p key={l} className="clan-l">
          {l}
        </p>
      ))}
    </Card>
  );
}

function PowerLine({ p }: { p: Power }) {
  return (
    <li>
      {p.name}
      {p.pool && ` · ${p.pool}`}
      {p.rouse !== null && ` · ${p.rouse} Rouse`}
      {p.requires && ` · needs ${p.requires}`}
      {p.note && <span className="note"> — {p.note}</span>}
    </li>
  );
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
function Written({ d }: { d: Discipline }) {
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
              <PowerLine key={i} p={p} />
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
                <li key={i}>
                  {x.name}
                  {x.level !== null && ` · level ${x.level}`}
                  {x.note && <span className="note"> — {x.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </>
  );
}

/** "1 dot unnamed" / "N dots unnamed": dots with no power named yet; null when every dot has one. */
function unnamed(d: Discipline): string | null {
  const n = d.dots - d.powers.length;
  return n <= 0 ? null : n === 1 ? "1 dot unnamed" : `${n} dots unnamed`;
}

/** A Discipline with dots: lit symbol, count, pips (dots while unlocked), and what's written under it. */
function DisciplineCard({ d, clan, locked, onDots }: { d: Discipline; clan: Clan; locked: boolean; onDots(v: number): void }) {
  const status = clanStatus(d, clan);
  const count = unnamed(d);
  return (
    <Card title={d.label} file className="lit s4" aside={count && <span className="hint">{count}</span>}>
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
      <Written d={d} />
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
function DimRow(props: { d: Discipline; id: string; open: boolean; onToggle(): void; locked: boolean; onDots(v: number): void }) {
  const { d, id, open, onToggle, locked, onDots } = props;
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
          <Written d={d} />
        </div>
      )}
    </div>
  );
}

export function PowersPage({ active }: PageProps) {
  const { sheet, warnings, locked } = active;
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
      <PageHead title="Powers" sub={locked ? EDIT_HINT : UNLOCKED_HINT} file locked={locked} />
      <div className="grid">
        <ClanCard clan={sheet.clan} />
        <Card
          title="Blood Potency"
          file
          className="neon s4 tall"
          aside={
            !locked && (
              <div className="step">
                <button type="button" aria-label="Lower Blood Potency" onClick={() => active.actions.setBloodPotency(sheet.bloodPotency - 1)}>
                  −
                </button>
                <button type="button" aria-label="Raise Blood Potency" onClick={() => active.actions.setBloodPotency(sheet.bloodPotency + 1)}>
                  +
                </button>
              </div>
            )
          }
        >
          <b className="huge" style={{ display: "block", marginTop: 14 }}>
            {sheet.bloodPotency}
          </b>
          <ul className="fxl">
            {bloodPotencyEffects(sheet.bloodPotency).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Card>
        {lit.map((d) => (
          <DisciplineCard key={d.key} d={d} clan={sheet.clan} locked={locked} onDots={(v) => active.actions.setDisciplineDots(d.key, v)} />
        ))}
        {lit.length === 0 && (
          <Card title="Disciplines" file className="s8">
            <p className="none">No Discipline has dots yet.</p>
          </Card>
        )}
        {dim.length > 0 && <h3 className="sect">Not learned yet · {dim.length}</h3>}
        {dim.map((d) => (
          <DimRow
            key={d.key}
            d={d}
            id={`${baseId}-${d.key}`}
            open={open.has(d.key)}
            onToggle={() => toggle(d.key)}
            locked={locked}
            onDots={(v) => active.actions.setDisciplineDots(d.key, v)}
          />
        ))}
        <FileNotes warnings={warnings} />
      </div>
    </>
  );
}
