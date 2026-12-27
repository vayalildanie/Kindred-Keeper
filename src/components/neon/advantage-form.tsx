"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { costOfAdding } from "@/lib/rules/xp";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import { tidy } from "@/lib/sheet/list-edits";
import { Dots } from "./page-parts";
import type { AdvantageDraft, Drafts } from "./use-drafts";

const TYPES: readonly (readonly [AdvantageSection, string])[] = [
  ["merits", "Merit"],
  ["backgrounds", "Background"],
  ["loresheets", "Loresheet"],
];

const COPY = {
  advantage: { open: "Add an advantage", section: "merits", example: "Haven" },
  flaw: { open: "Add a flaw", section: "flaws", example: "Enemy (the Sheriff)" },
} as const;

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
  if (locked) return null;

  if (!draft) {
    return (
      <div className="choosers">
        <button
          type="button"
          className="btn"
          onClick={() => {
            flushSync(() => drafts.set(kind, { section: copy.section, name: "", dots: 1, note: "" }));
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
        actions.addAdvantage(draft.section, { name: draft.name, dots: draft.dots, note: draft.note });
        close();
      }}
    >
      {kind === "advantage" && (
        <label>
          Type
          <select value={draft.section} onChange={(e) => change({ section: e.target.value as AdvantageSection })}>
            {TYPES.map(([section, label]) => (
              <option key={section} value={section}>
                {label}
              </option>
            ))}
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
        <Dots name="Dots" value={draft.dots} disabled={false} onChange={(dots) => change({ dots: Math.max(1, dots) })} />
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
