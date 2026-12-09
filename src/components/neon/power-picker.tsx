"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { findEntry, type ListKind } from "@/lib/powers/list";
import { choicesFor } from "@/lib/powers/qualify";
import { priceChanges, totalCost } from "@/lib/rules/xp";
import type { ListName } from "@/lib/sheet/disciplines-section";
import type { Sheet } from "@/lib/sheet/types";
import { PowerCard } from "./power-card";

/** What the Powers page is asking: a power or rite to pick, or one to drop. `then` follows it (a rite after a power). */
export type Ask =
  | { mode: "pick"; key: string; kind: ListKind; maxLevel: number; free: boolean; then?: Ask }
  | { mode: "drop"; key: string; list: ListName; then?: Ask };

export const LIST_OF_KIND: Record<ListKind, ListName> = { power: "powers", ritual: "rituals", ceremony: "ceremonies", formula: "formulae" };
const KIND_OF_LIST: Record<ListName, ListKind> = { powers: "power", rituals: "ritual", ceremonies: "ceremony", formulae: "formula" };

function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
  }, [title]);
  return (
    <div className="pick-wrap">
      <div
        ref={box}
        role="dialog"
        aria-label={title}
        className="card pick"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <div className="ch">
          <h3 className="h">{title}</h3>
          <button type="button" className="btn ghost" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function pickTitle(ask: Extract<Ask, { mode: "pick" }>, label: string, limited: boolean): string {
  const level = limited ? ` (level ${ask.maxLevel} or below)` : "";
  if (ask.kind === "power") return `Choose a ${label} power${level}`;
  return `Choose a ${ask.free ? "free " : ""}${ask.kind}${level}`;
}

/** The sheet with one entry taken out of a Discipline's list (to price keeping it). */
function without(sheet: Sheet, key: string, list: ListName, name: string): Sheet {
  return { ...sheet, disciplines: sheet.disciplines.map((d) => (d.key === key ? { ...d, [list]: d[list].filter((x) => x.name !== name) } : d)) };
}

/**
 * The dialog for `ask`: the choices a dot offers (spending blocks unmet amalgams and prerequisites; unlocked marks
 * them), or the entries to drop after a lowered dot.
 */
export function AskDialog({ ask, active, onDone }: { ask: Ask; active: ActiveSheet; onDone(next: Ask | null): void }) {
  const { sheet, spending } = active;
  const d = sheet.disciplines.find((x) => x.key === ask.key);
  if (!d) return null;

  if (ask.mode === "drop") {
    const items = [...d[ask.list]].sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
    const kind = KIND_OF_LIST[ask.list];
    let keepCost = 0;
    if (spending && ask.list !== "powers" && items[0]) {
      keepCost = totalCost(priceChanges(spending.start, sheet)) - totalCost(priceChanges(spending.start, without(sheet, d.key, ask.list, items[0].name)));
    }
    return (
      <Dialog title={kind === "power" ? `Choose a ${d.label} power to drop` : `Choose a ${kind} to drop`} onClose={() => onDone(ask.then ?? null)}>
        <p className="hint">
          {d.label} has {d.dots} {d.dots === 1 ? "dot" : "dots"} now.
        </p>
        <ul className="choices">
          {items.map((x) => (
            <li key={x.name}>
              <button
                type="button"
                className="choice"
                onClick={() => {
                  active.actions.editDiscipline(d.key, { remove: [{ list: ask.list, names: [x.name] }] });
                  onDone(ask.then ?? null);
                }}
              >
                Drop {x.name}
                {x.level !== null && ` · ${x.level}`}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn ghost" onClick={() => onDone(ask.then ?? null)}>
          {keepCost > 0 ? `Keep it: ${keepCost} XP` : "Keep them all"}
        </button>
      </Dialog>
    );
  }

  const limited = spending !== null || ask.free || ask.kind === "power";
  const choices = choicesFor(sheet, d.key, ask.kind, limited ? ask.maxLevel : 5);
  const list = LIST_OF_KIND[ask.kind];
  return (
    <Dialog title={pickTitle(ask, d.label, limited)} onClose={() => onDone(ask.then ?? null)}>
      {choices.length === 0 && <p className="none">Nothing left to choose at this level.</p>}
      <ul className="choices">
        {choices.map(({ entry, missing }) => {
          const above = entry.level > d.dots;
          const blocked = spending !== null && (missing.length > 0 || above);
          return (
            <li key={entry.name} className="choice-row">
              <button
                type="button"
                className="choice"
                disabled={blocked}
                onClick={() => {
                  active.actions.editDiscipline(d.key, { add: [{ list, names: [entry.name] }] });
                  onDone(ask.then ?? null);
                }}
              >
                {entry.name} · {entry.level}
                {missing.length > 0 && ` · needs ${missing.join(", ")}`}
                {above && " · above its dots"}
              </button>
              <div className="pcard shut">
                {missing.length > 0 ? <p className="pc-n">Needs {missing.join(", ")} first.</p> : <PowerCard entry={entry} />}
              </div>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

/** A power or rite on the sheet: its card on hover, focus or tap; "not in the list" when the list doesn't have it. */
export function EntryLine({ name, detail, needs, id }: { name: string; detail: string; needs: string[]; id: string }) {
  const entry = findEntry(name);
  const tail = `${detail}${needs.length ? ` · needs ${needs.join(", ")}` : ""}`;
  if (!entry) {
    return (
      <li>
        {name}
        {tail} · not in the list
      </li>
    );
  }
  return <EntryWithCard name={name} tail={tail} id={id} />;
}

function EntryWithCard({ name, tail, id }: { name: string; tail: string; id: string }) {
  const entry = findEntry(name)!;
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<"left" | "right">("left");
  const updateAlign = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setAlign(rect.left + 320 > window.innerWidth - 16 ? "right" : "left");
  };
  return (
    <li className="pline" onMouseEnter={(e) => updateAlign(e.currentTarget)} onFocus={(e) => updateAlign(e.currentTarget)}>
      <button type="button" className="pname" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {name}
        {tail}
      </button>
      <div id={id} role="region" aria-label={name} data-align={align} className={open ? "pcard" : "pcard shut"}>
        <PowerCard entry={entry} />
      </div>
    </li>
  );
}
