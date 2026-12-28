import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import type { Advantage } from "@/lib/sheet/types";
import { OwnDots } from "./read-only";
import { usePress } from "./use-press";

const FROM: Record<NonNullable<Advantage["from"]>, string> = {
  predator: "from predator type",
  clan_curse: "from clan curse",
  thin_blood: "thin-blood",
  play: "bought with XP",
};

/** Where an entry came from, in words; null when the file doesn't say. */
export function originText(a: Advantage, section: AdvantageSection): string | null {
  if (a.from === null) return null;
  return a.from === "play" && section === "flaws" ? "gained in play" : FROM[a.from];
}

/** Finds an entry's name on the page again, to put the focus back on it. */
export const entryId = (section: AdvantageSection, name: string) => `entry-${section}-${name}`;

/** A name that a double-click, a hold or Enter opens. */
function EntryName({ section, name, onEdit }: { section: AdvantageSection; name: string; onEdit(section: AdvantageSection, name: string): void }) {
  const press = usePress(() => onEdit(section, name));
  return (
    <button type="button" id={entryId(section, name)} className="n2 advn" title="Double-click or hold to edit" aria-haspopup="dialog" {...press}>
      {name}
    </button>
  );
}

/** One section of merits, backgrounds, loresheets or flaws. While `editable`, each opens and can be removed. */
export function AdvantageList(props: {
  list: Advantage[];
  section: AdvantageSection;
  editable: boolean;
  onEdit(section: AdvantageSection, name: string): void;
  onRemove(section: AdvantageSection, name: string): void;
}) {
  const { list, section, editable, onEdit, onRemove } = props;
  if (list.length === 0) return <p className="none">None in your file.</p>;
  return (
    <ul className="lst">
      {list.map((a) => {
        const origin = originText(a, section);
        return (
          <li key={a.name}>
            {editable ? <EntryName section={section} name={a.name} onEdit={onEdit} /> : <span className="n2">{a.name}</span>}
            <OwnDots value={a.dots} />
            {origin && <span className="tag">{origin}</span>}
            {a.note && <span className="note">{a.note}</span>}
            {editable && (
              <button type="button" className="btn ghost rm-btn" aria-label={`Remove ${a.name}`} onClick={() => onRemove(section, a.name)}>
                Remove
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
