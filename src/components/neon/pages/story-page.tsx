"use client";

import { useState, type ReactNode } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import type { StoryField } from "@/lib/sheet/edit";
import { CLANS, canonicalKey } from "@/lib/sheet/names";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import type { Advantage } from "@/lib/sheet/types";
import { AdvantageForm } from "../advantage-form";
import { ConvictionsCard } from "../convictions-card";
import { ConfirmRemove } from "../dialog";
import { PageHead, type PageProps } from "../page-parts";
import { PredatorTypeCard } from "../predator-type-card";
import { Card, FileNotes, Pips, PlainValue } from "../read-only";
import { StoryNotes } from "../story-notes";

const FROM: Record<NonNullable<Advantage["from"]>, string> = {
  predator: "from predator type",
  clan_curse: "from clan curse",
  thin_blood: "thin-blood",
  play: "bought with XP",
};

function Items({
  list,
  section,
  removable,
  onRemove,
}: {
  list: Advantage[];
  section: AdvantageSection;
  removable: boolean;
  onRemove: (section: AdvantageSection, name: string) => void;
}) {
  if (list.length === 0) return <p className="none">None in your file.</p>;
  return (
    <ul className="lst">
      {list.map((a) => (
        <li key={a.name}>
          <span className="n2">{a.name}</span>
          <Pips value={a.dots} />
          {a.from && <span className="tag">{a.from === "play" && section === "flaws" ? "gained in play" : FROM[a.from]}</span>}
          {a.note && <span className="note">{a.note}</span>}
          {removable && (
            <button type="button" className="btn ghost rm-btn" aria-label={`Remove ${a.name}`} onClick={() => onRemove(section, a.name)}>
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function IdentityInput({
  title,
  field,
  initial,
  active,
}: {
  title: string;
  field: StoryField;
  initial: string;
  active: ActiveSheet;
}) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);

  function commit() {
    if (!dirty) return;
    setDirty(false);
    if (draft !== initial) active.actions.setStoryField(field, draft);
  }

  return (
    <input
      type="text"
      aria-label={title}
      className="story-in"
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        setDirty(true);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function IdentityField({
  title,
  field,
  text,
  className,
  active,
  extra,
}: {
  title: string;
  field: StoryField;
  text: string | null;
  className: string;
  active: ActiveSheet;
  extra?: ReactNode;
}) {
  const editable = !active.locked && active.spending === null;
  return (
    <Card title={title} file={!editable} className={className}>
      {editable ? (
        <IdentityInput key={`${active.storageKey ?? ""}:${field}:${text ?? ""}`} title={title} field={field} initial={text ?? ""} active={active} />
      ) : text ? (
        <p className="q">{text}</p>
      ) : (
        <p className="q none">Not in your file.</p>
      )}
      {extra}
    </Card>
  );
}

/** Clan chooser (v1.01): writes `clan:` into the file, so it travels with an export. Only while unlocked. */
function ClanCard({ active }: Pick<PageProps, "active">) {
  const { sheet, locked } = active;
  const spending = active.spending !== null;
  const custom = sheet.clan.kind === "custom";
  return (
    <Card title="Clan" className="s4">
      <div className="clan-pick">
        <select
          aria-label="Clan"
          value={sheet.clan.label}
          disabled={locked || spending}
          onChange={(e) => active.actions.setClan(e.target.value)}
        >
          {custom && <option value={sheet.clan.label}>{sheet.clan.label}</option>}
          {CLANS.map(([key, label]) => (
            <option key={key} value={label}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p className="hint">
        {locked ? "Unlock editing on More to change the clan." : spending ? "Finish spending experience to change the clan." : "Saved into your file; Export keeps it."}
      </p>
    </Card>
  );
}

/** Every dot on a card, wherever it came from (1.14: no creation limits). */
const totalDots = (...lists: Advantage[][]) => lists.flat().reduce((n, a) => n + a.dots, 0);

export function StoryPage({ active, drafts }: PageProps) {
  const { sheet, warnings } = active;
  const advantageDots = totalDots(sheet.merits, sheet.backgrounds, sheet.loresheets);
  const flawDots = totalDots(sheet.flaws);
  const removable = !active.locked;
  const [pending, setPending] = useState<{ section: AdvantageSection; name: string } | null>(null);
  const askRemove = (section: AdvantageSection, name: string) => setPending({ section, name });
  const facts = sheet.generation !== null ? `Generation ${sheet.generation}` : "";
  const structuredNotes = sheet.notes === null ? sheet.extras.find((x) => canonicalKey(x.key) === "notes") : undefined;
  const extras = structuredNotes ? sheet.extras.filter((x) => x !== structuredNotes) : sheet.extras;
  return (
    <>
      <PageHead title="Story" sub="Notes save as you type. Unlock editing to change character details." file />
      <div className="grid">
        <StoryNotes active={active} />
        <IdentityField title="Concept" field="concept" text={sheet.concept} className="s8 lg" active={active} />
        <ClanCard active={active} />
        <IdentityField
          title="Sire"
          field="sire"
          text={sheet.sire}
          className="s4"
          active={active}
          extra={facts ? <p className="hint">{facts}</p> : undefined}
        />
        <IdentityField title="Ambition" field="ambition" text={sheet.ambition} className="s4" active={active} />
        <IdentityField title="Desire" field="desire" text={sheet.desire} className="s4" active={active} />
        <ConvictionsCard active={active} drafts={drafts} />
        <PredatorTypeCard active={active} />
        <Card
          title="Advantages"
          file={active.locked}
          className="s7"
          aside={
            <span className="bud">
              {advantageDots}
              <small> {advantageDots === 1 ? "dot" : "dots"}</small>
            </span>
          }
        >
          <h4 className="sub">Merits</h4>
          <Items list={sheet.merits} section="merits" removable={removable} onRemove={askRemove} />
          <h4 className="sub">Backgrounds</h4>
          <Items list={sheet.backgrounds} section="backgrounds" removable={removable} onRemove={askRemove} />
          {sheet.loresheets.length > 0 && (
            <>
              <h4 className="sub">Loresheets</h4>
              <Items list={sheet.loresheets} section="loresheets" removable={removable} onRemove={askRemove} />
            </>
          )}
          <AdvantageForm kind="advantage" active={active} drafts={drafts} />
        </Card>
        <Card
          title="Flaws"
          file={active.locked}
          className="s5"
          aside={
            <span className="bud">
              {flawDots}
              <small> {flawDots === 1 ? "dot" : "dots"}</small>
            </span>
          }
        >
          <Items list={sheet.flaws} section="flaws" removable={removable} onRemove={askRemove} />
          <AdvantageForm kind="flaw" active={active} drafts={drafts} />
        </Card>
        {extras.map((x) => (
          <Card key={x.key} title={x.key} file className="s6 ex">
            <PlainValue value={x.value} />
          </Card>
        ))}
        <FileNotes warnings={warnings} />
      </div>
      {pending && (
        <ConfirmRemove
          title={`Remove ${pending.name}?`}
          detail="This removes the entry from your character file. Undo takes it back."
          onCancel={() => setPending(null)}
          onRemove={() => {
            active.actions.removeAdvantage(pending.section, pending.name);
            setPending(null);
          }}
        />
      )}
    </>
  );
}
