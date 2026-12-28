"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { costOfAdding } from "@/lib/rules/xp";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import { tidy } from "@/lib/sheet/list-edits";
import { DotStepper } from "./page-parts";
import type { AdvantageDraft, Drafts } from "./use-drafts";

const COPY = {
  advantage: {
    open: "Add an advantage",
    section: "merits",
    example: "Haven",
    types: [
      ["merits", "Merit"],
      ["backgrounds", "Background"],
      ["loresheets", "Loresheet"],
    ],
    thinBlood: "Thin-blood merit",
  },
  flaw: { open: "Add a flaw", section: "flaws", example: "Enemy (the Sheriff)", types: [["flaws", "Flaw"]], thinBlood: "Thin-blood flaw" },
} as const;

/** The Type of a thin-blood's own merit or flaw (1.14), which the file keeps with the rest of its section. */
const THIN_BLOOD = "thin_blood";

/** "Costs 6 XP · 3 left after": what adding the draft would do to the session. */
function priceLine({ sheet, spending }: ActiveSheet, draft: AdvantageDraft): string | null {
  if (spending === null) return null;
  if (draft.section === "flaws") return "Flaws cost no XP and give none back.";
  const cost = costOfAdding(spending.start, sheet, draft.section, tidy(draft.name), draft.dots);
  const { earned, spent } = sheet.tracking.experience;
  const left = earned - spent - cost;
  return `Costs ${cost} XP · ${left < 0 ? `${-left} over` : `${left} left`} after`;
}

/** 1.13: the button on Story's Advantages or Flaws card and the form it opens; nothing while locked. */
export function AdvantageForm({ kind, active, drafts }: { kind: "advantage" | "flaw"; active: ActiveSheet; drafts: Drafts }) {
  const { sheet, locked, actions } = active;
  const copy = COPY[kind];
  const draft = drafts.values[kind];
  const name = useRef<HTMLInputElement>(null);
  /** The name Add last refused; the message goes once the name or type changes. */
  const [refused, setRefused] = useState<string | null>(null);
  // 1.14: offered in ordinary editing only; bought with XP, one is an ordinary merit.
  const offersThinBlood = sheet.clan.kind === "thin-blood" && active.spending === null;
  if (locked) return null;

  if (!draft) {
    return (
      <div className="choosers">
        <button
          type="button"
          className="btn"
          onClick={() => {
            flushSync(() => drafts.set(kind, { section: copy.section, name: "", dots: 1, note: "", thinBlood: false }));
            name.current?.focus();
          }}
        >
          {copy.open}
        </button>
      </div>
    );
  }

  const change = (part: Partial<AdvantageDraft>) => {
    setRefused(null);
    drafts.set(kind, { ...draft, ...part });
  };
  const close = () => {
    setRefused(null);
    drafts.set(kind, null);
  };
  const price = priceLine(active, draft);

  return (
    <form
      className="add-form"
      onSubmit={(e) => {
        e.preventDefault();
        const typed = tidy(draft.name);
        const taken = sheet[draft.section].some((a) => a.name.toLowerCase() === typed.toLowerCase());
        if (!typed || taken) {
          setRefused(taken ? typed : null);
          name.current?.focus();
          return;
        }
        if (actions.addAdvantage(draft.section, { name: draft.name, dots: draft.dots, note: draft.note, thinBlood: draft.thinBlood })) close();
      }}
    >
      {(kind === "advantage" || offersThinBlood) && (
        <label>
          Type
          <select
            value={draft.thinBlood && offersThinBlood ? THIN_BLOOD : draft.section}
            onChange={(e) => {
              const thinBlood = e.target.value === THIN_BLOOD;
              change({ section: thinBlood ? copy.section : (e.target.value as AdvantageSection), thinBlood });
            }}
          >
            {copy.types.map(([section, label]) => (
              <option key={section} value={section}>
                {label}
              </option>
            ))}
            {offersThinBlood && <option value={THIN_BLOOD}>{copy.thinBlood}</option>}
          </select>
        </label>
      )}
      <label>
        Name
        <input ref={name} className="story-in" type="text" placeholder={copy.example} value={draft.name} onChange={(e) => change({ name: e.target.value })} />
      </label>
      {refused !== null && (
        <p className="cost" role="alert">
          {refused} is already on your sheet.
        </p>
      )}
      <div className="dl">
        <span>Dots</span>
        <DotStepper value={draft.dots} onChange={(dots) => change({ dots })} />
      </div>
      <label>
        Note (optional)
        <input className="story-in" type="text" value={draft.note} onChange={(e) => change({ note: e.target.value })} />
      </label>
      {price !== null && (
        <p className="cost" role="status">
          {price}
        </p>
      )}
      <div className="choosers">
        <button type="submit" className="btn">
          Add
        </button>
        <button type="button" className="btn ghost" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
