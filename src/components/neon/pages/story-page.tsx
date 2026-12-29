"use client";

import { useState } from "react";
import { advantageRollName } from "@/lib/rules/aliases";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import type { StoryField } from "@/lib/sheet/edit";
import { CLANS, canonicalKey } from "@/lib/sheet/names";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import type { Advantage } from "@/lib/sheet/types";
import { AdvantageEditor } from "../advantage-editor";
import { AdvantageForm } from "../advantage-form";
import { AdvantageList, entryId } from "../advantage-list";
import { ConvictionsCard } from "../convictions-card";
import { ConfirmRemove } from "../dialog";
import { PageHead, type PageProps } from "../page-parts";
import { PredatorTypeCard } from "../predator-type-card";
import { Card, FileNotes, PlainValue } from "../read-only";
import { StoryNotes } from "../story-notes";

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
}: {
  title: string;
  field: StoryField;
  text: string | null;
  className: string;
  active: ActiveSheet;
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

export function StoryPage({ active, drafts, addToCommand }: PageProps) {
  const { sheet, warnings } = active;
  const advantageDots = totalDots(sheet.merits, sheet.backgrounds, sheet.loresheets);
  const flawDots = totalDots(sheet.flaws);
  const editable = !active.locked;
  const [editing, setEditing] = useState<{ section: AdvantageSection; name: string } | null>(null);
  const edit = (section: AdvantageSection, name: string) => setEditing({ section, name });
  const help = active.locked
    ? "Notes save as you type. Tap an advantage to add its dots to the roll, or a flaw to subtract them. Unlock editing to change character details."
    : `Double-click or hold an advantage or flaw to change its ${active.spending ? "dots" : "name or dots"}.`;
  const [pending, setPending] = useState<{ section: AdvantageSection; name: string } | null>(null);
  const askRemove = (section: AdvantageSection, name: string) => setPending({ section, name });
  const entry = { onEdit: edit, onRemove: askRemove, rollName: (a: Advantage) => advantageRollName(a, sheet), onAdd: addToCommand };
  const structuredNotes = sheet.notes === null ? sheet.extras.find((x) => canonicalKey(x.key) === "notes") : undefined;
  const extras = structuredNotes ? sheet.extras.filter((x) => x !== structuredNotes) : sheet.extras;
  return (
    <>
      <PageHead title="Story" sub={help} file />
      <div className="grid">
        <StoryNotes active={active} />
        <IdentityField title="Concept" field="concept" text={sheet.concept} className="s8 lg" active={active} />
        <ClanCard active={active} />
        <IdentityField title="Sire" field="sire" text={sheet.sire} className="s4" active={active} />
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
          <AdvantageList list={sheet.merits} section="merits" editable={editable} {...entry} />
          <h4 className="sub">Backgrounds</h4>
          <AdvantageList list={sheet.backgrounds} section="backgrounds" editable={editable} {...entry} />
          {sheet.loresheets.length > 0 && (
            <>
              <h4 className="sub">Loresheets</h4>
              <AdvantageList list={sheet.loresheets} section="loresheets" editable={editable} {...entry} />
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
          <AdvantageList list={sheet.flaws} section="flaws" editable={editable} {...entry} />
          <AdvantageForm kind="flaw" active={active} drafts={drafts} />
        </Card>
        {extras.map((x) => (
          <Card key={x.key} title={x.key} file className="s6 ex">
            <PlainValue value={x.value} />
          </Card>
        ))}
        <FileNotes warnings={warnings} />
      </div>
      {editing && editable && (
        <AdvantageEditor
          {...editing}
          active={active}
          onRenamed={(name) => setEditing({ ...editing, name })}
          onClose={() => {
            setEditing(null);
            document.getElementById(entryId(editing.section, editing.name))?.focus();
          }}
        />
      )}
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
