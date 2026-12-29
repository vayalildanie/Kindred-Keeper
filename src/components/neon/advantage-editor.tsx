"use client";

import { useState } from "react";
import type { ActiveSheet, Spending } from "@/lib/character/use-active-sheet";
import { costOfEntry } from "@/lib/rules/xp";
import { tidy } from "@/lib/sheet/list-edits";
import type { AdvantageSection } from "@/lib/sheet/read-advantages";
import type { Sheet } from "@/lib/sheet/types";
import { originText } from "./advantage-list";
import { Dialog } from "./dialog";
import { DotStepper, xpLeft } from "./page-parts";

const KIND: Record<AdvantageSection, string> = { merits: "Merit", backgrounds: "Background", loresheets: "Loresheet", flaws: "Flaw" };

/** What this entry has cost in the session, and what is left. */
function priceLine(sheet: Sheet, spending: Spending, section: AdvantageSection, name: string): string {
  if (section === "flaws") return `Flaws cost no XP and give none back. · ${xpLeft(sheet)}`;
  const { from, to, cost } = costOfEntry(spending.start, sheet, section, name);
  return `${to > from ? `${from} → ${to} dots costs ${cost} XP` : "3 XP for each new dot"} · ${xpLeft(sheet)}`;
}

/** 1.14: one advantage or flaw: its dots, saved as they change, and in ordinary editing its name. */
export function AdvantageEditor(props: { section: AdvantageSection; name: string; active: ActiveSheet; onRenamed(name: string): void; onClose(): void }) {
  const { section, name, active, onRenamed, onClose } = props;
  const { sheet, spending, actions } = active;
  const [typed, setTyped] = useState(name);
  const [problem, setProblem] = useState<string | null>(null);
  const entry = sheet[section].find((a) => a.name === name);
  if (!entry) return null;
  const origin = originText(entry, section);

  function change(part: { name?: string; dots?: number }): boolean {
    const ok = actions.editAdvantage(section, name, part);
    const twice = sheet[section].filter((a) => a.name.toLowerCase() === name.toLowerCase()).length > 1;
    setProblem(
      ok
        ? null
        : twice
          ? `Your file lists ${name} more than once. Export, rename one in a text editor, then import.`
          : "Your file writes this in a shape the app can't change. Export, fix it in a text editor, then import.",
    );
    return ok;
  }
  function saveName() {
    const next = tidy(typed);
    if (!next) return setProblem("It needs a name.");
    if (sheet[section].some((a) => a !== entry && a.name.toLowerCase() === next.toLowerCase())) return setProblem(`${next} is already on your sheet.`);
    if (next !== name) {
      if (!change({ name: next })) return;
      onRenamed(next);
    }
    setTyped(next);
  }

  return (
    <Dialog title={`Edit ${KIND[section]}`} onClose={onClose}>
      <h4 className="sub">Name</h4>
      {spending ? (
        <>
          <p className="q">{name}</p>
          <p className="hint">Finish spending experience to change the name.</p>
        </>
      ) : (
        <form
          className="own"
          onSubmit={(e) => {
            e.preventDefault();
            saveName();
          }}
        >
          <input
            className="story-in"
            type="text"
            aria-label="Name"
            value={typed}
            onChange={(e) => {
              setProblem(null);
              setTyped(e.target.value);
            }}
          />
          <button type="submit" className="btn">
            Save name
          </button>
        </form>
      )}
      {problem !== null && (
        <p className="cost" role="alert">
          {problem}
        </p>
      )}
      <h4 className="sub">Dots</h4>
      <DotStepper value={entry.dots} onChange={(dots) => change({ dots })} />
      {spending && (
        <p className="cost" role="status">
          {priceLine(sheet, spending, section, name)}
        </p>
      )}
      {origin && <p className="hint">{origin[0].toUpperCase() + origin.slice(1)}.</p>}
    </Dialog>
  );
}
