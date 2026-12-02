import { DISCIPLINES, RULES, inClanDisciplines } from "@/lib/sheet/names";
import type { Clan, Discipline, Power } from "@/lib/sheet/types";
import { Dots, EDIT_HINT, PageHead, type PageProps } from "../page-parts";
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
  if (clan.kind === "caitiff") lines = ["Caitiff have no in-clan Disciplines. Any can be learned, at new level × 6 experience."];
  else if (clan.kind === "thin-blood") lines = ["Thin-blood Alchemy is yours. Other Disciplines usually come only through thin-blood Merits or your Storyteller."];
  else if (clan.kind === "custom") lines = ["Your clan isn't one the app knows, so it can't say which Disciplines are in clan."];
  else
    lines = [
      `In clan: ${inClanDisciplines(clan).map(words).join(" · ")}.`,
      "Any other Discipline is allowed: it costs more experience (new level × 7 instead of × 5) and usually needs a teacher.",
    ];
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

function DisciplineCard({ d, clan, locked, onDots }: { d: Discipline; clan: Clan; locked: boolean; onDots(v: number): void }) {
  const status = clanStatus(d, clan);
  const open = d.dots - d.powers.length;
  const lists: [string, string[]][] = [
    ["Rituals", d.rituals],
    ["Ceremonies", d.ceremonies],
    ["Formulae", d.formulae],
  ];
  const tag = status === "in" ? <span className="tag">In clan</span> : status === "out" ? <span className="tag ooc">Out of clan</span> : undefined;
  return (
    <Card title={d.label} file className="s4" aside={tag}>
      <div className="dn">
        <b className="big">{d.dots}</b>
        {locked ? <Pips value={d.dots} /> : <Dots name={d.label} value={d.dots} disabled={false} onChange={onDots} />}
      </div>
      {!locked && status === "out" && (
        <p className="remind">
          {clan.kind === "thin-blood"
            ? "Thin-bloods usually gain this only through a thin-blood Merit or their Storyteller."
            : `Not one of ${clan.label}'s Disciplines: allowed, but it costs more experience and usually needs a teacher.`}
        </p>
      )}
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
      {open > 0 && <p className="hint">{open === 1 ? "1 dot without a power named" : `${open} dots without a power named`}</p>}
      {d.method && <p className="hint">Method: {d.method}</p>}
      {lists.map(([label, items]) =>
        items.length > 0 ? (
          <div key={label}>
            <h4 className="sub">{label}</h4>
            <ul className="pw">
              {items.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </Card>
  );
}

export function PowersPage({ active }: PageProps) {
  const { sheet, warnings, locked } = active;
  return (
    <>
      <PageHead title="Powers" sub={locked ? EDIT_HINT : UNLOCKED_HINT} file />
      <div className="grid">
        <ClanCard clan={sheet.clan} />
        <Card title="Blood Potency" file className="neon s4 tall">
          <b className="huge" style={{ display: "block", marginTop: 14 }}>
            {sheet.bloodPotency}
          </b>
          <ul className="fxl">
            {bloodPotencyEffects(sheet.bloodPotency).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Card>
        {sheet.disciplines.map((d) => (
          <DisciplineCard key={d.key} d={d} clan={sheet.clan} locked={locked} onDots={(v) => active.actions.setDisciplineDots(d.key, v)} />
        ))}
        {sheet.disciplines.length === 0 && (
          <Card title="Disciplines" file className="s8">
            <p className="none">No disciplines in your file yet.</p>
          </Card>
        )}
        <FileNotes warnings={warnings} />
      </div>
    </>
  );
}
