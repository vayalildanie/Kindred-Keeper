import { RULES } from "@/lib/sheet/names";
import type { Discipline } from "@/lib/sheet/types";
import { EDIT_HINT, PageHead, type PageProps } from "../page-parts";
import { Card, FileNotes, Pips } from "../read-only";

/** Blood Potency effects in words, looked up from the rules table. */
export function bloodPotencyEffects(bp: number): string[] {
  const row = RULES.bloodPotency[Math.min(10, Math.max(0, bp))];
  return [
    `Blood surge +${row.surge} dice`,
    `Mend ${row.mend} superficial per Rouse`,
    row.powerBonus > 0 ? `Discipline power bonus +${row.powerBonus} dice` : "No discipline power bonus",
    row.rouseReroll > 0 ? `Re-roll Rouse for powers of level ${row.rouseReroll} and below` : "No Rouse re-roll",
    `Bane severity ${row.baneSeverity}`,
  ];
}

function DisciplineCard({ d }: { d: Discipline }) {
  const lists: [string, string[]][] = [
    ["Rituals", d.rituals],
    ["Ceremonies", d.ceremonies],
    ["Formulae", d.formulae],
  ];
  return (
    <Card title={d.label} file className="s4" aside={d.outOfClan ? <span className="tag ooc">Out of clan</span> : undefined}>
      <div className="dn">
        <b className="big">{d.dots}</b>
        <Pips value={d.dots} />
      </div>
      {d.powers.length > 0 && (
        <ul className="pw">
          {d.powers.map((p, i) => (
            <li key={i}>
              {p.name}
              {p.level !== null && ` · level ${p.level}`}
              {p.pool && ` · ${p.pool}`}
              {p.rouse !== null && ` · ${p.rouse} Rouse`}
              {p.requires && ` · needs ${p.requires}`}
              {p.note && <span className="note"> — {p.note}</span>}
            </li>
          ))}
        </ul>
      )}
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
  const { sheet, warnings } = active;
  return (
    <>
      <PageHead title="Powers" sub={EDIT_HINT} file />
      <div className="grid">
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
          <DisciplineCard key={d.key} d={d} />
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
