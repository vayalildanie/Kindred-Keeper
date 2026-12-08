import type { ListEntry } from "@/lib/powers/list";

const KIND_WORD = { power: "Power", ritual: "Ritual", ceremony: "Ceremony", formula: "Formula" } as const;

/**
 * A power, ritual, ceremony or formula from the power list: its facts, and the wiki's effect and notes as written,
 * credited (CC BY-SA 3.0).
 */
export function PowerCard({ entry }: { entry: ListEntry }) {
  const rows: [string, string | null][] = [
    ["Cost", entry.cost],
    ["Amalgam", entry.amalgam],
    ["Needs first", entry.prerequisite],
    ["Dice pool", entry.dicePool],
    ["Against", entry.opposingPool],
    ["Duration", entry.duration],
  ];
  return (
    <div className="pcard-in">
      <p className="pc-k">
        {KIND_WORD[entry.kind]} · level {entry.level}
      </p>
      <dl className="pc-dl">
        {rows
          .filter((r): r is [string, string] => r[1] !== null)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {entry.effect && <p className="pc-e">{entry.effect}</p>}
      {entry.notes && <p className="pc-n">{entry.notes}</p>}
      {entry.source.length > 0 && <p className="pc-s">{entry.source.join(" · ")}</p>}
      <p className="pc-c">From the Paradox VTM wiki, CC BY-SA 3.0.</p>
    </div>
  );
}
