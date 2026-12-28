"use client";

import { useRef, useState } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { nextSpecialtyCost } from "@/lib/rules/xp";
import { specialtyLimit } from "@/lib/sheet/limits";
import { keyWords } from "@/lib/sheet/names";
import { suggestionsFor, type Suggestion } from "@/lib/specialties/list";
import { Dialog } from "./dialog";
import { xpLeft } from "./page-parts";

/** How many specialties the skill holds, and why (1.14). */
function limitLine(skill: string, count: number, dots: number): string {
  const label = keyWords(skill);
  const holds = specialtyLimit(skill, dots);
  if (skill === "craft") return `${count} of ${holds}. Craft isn't limited by its dots.`;
  if (holds === 0) return `${label} has no dots yet, so it can't hold a specialty.`;
  return `${count} of ${holds}. ${count >= holds ? `${label} holds one specialty per dot; raise it to add another.` : "One specialty per dot."}`;
}

/** While spending: what the next one costs, and what's left. */
function priceLine({ sheet, spending }: ActiveSheet, skill: string): string | null {
  if (spending === null) return null;
  const cost = nextSpecialtyCost(spending.start, sheet, skill);
  return `${cost === 0 ? `The first ${keyWords(skill)} specialty is free` : `The next one costs ${cost} XP`} · ${xpLeft(sheet)}`;
}

/** 1.13: one skill's specialties: remove those on the sheet, take a suggestion, or type one. It stays open to add several. */
export function SpecialtyPicker({ skill, active, onClose }: { skill: string; active: ActiveSheet; onClose(): void }) {
  const [typed, setTyped] = useState("");
  const yours = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const label = keyWords(skill);
  const owned = active.sheet.specialties[skill] ?? [];
  const { left, listed } = suggestionsFor(skill, owned);
  const dots = active.sheet.skills[skill] ?? 0;
  const full = owned.length >= specialtyLimit(skill, dots);
  const price = full ? null : priceLine(active, skill);

  // The pressed button is gone after a change, so focus moves to the list it changed and Escape keeps working.
  const add = (name: string) => {
    active.actions.addSpecialty(skill, name);
    yours.current?.focus({ preventScroll: true });
  };
  const remove = (name: string) => {
    active.actions.removeSpecialty(skill, name);
    yours.current?.focus({ preventScroll: true });
  };
  const take = ({ label: name, finish }: Suggestion) => {
    if (finish === null) return add(name);
    setTyped(finish);
    const el = input.current;
    if (!el) return;
    // Written now as well as in state, so the cursor can go to its end.
    el.value = finish;
    el.focus();
    el.setSelectionRange(finish.length, finish.length);
  };

  return (
    <Dialog title={`${label} specialties`} onClose={onClose}>
      <p className="hint">{limitLine(skill, owned.length, dots)}</p>
      {price !== null && (
        <p className="cost" role="status">
          {price}
        </p>
      )}
      <h4 className="sub" ref={yours} tabIndex={-1}>
        Yours
      </h4>
      {owned.length === 0 ? (
        <p className="none">None yet.</p>
      ) : (
        <ul className="lst">
          {owned.map((name, i) => (
            <li key={i}>
              <span className="n2">{name}</span>
              <button type="button" className="btn ghost rm-btn" aria-label={`Remove ${name}`} onClick={() => remove(name)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <h4 className="sub">Suggested</h4>
      {left.length === 0 ? (
        <p className="none">{listed ? "You have them all." : `No suggestions for ${label} yet.`} Type your own below.</p>
      ) : (
        <div className="sugg">
          {left.map((s) => (
            <button key={s.label} type="button" className="btn ghost" disabled={full} onClick={() => take(s)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      <h4 className="sub">Your own</h4>
      <form
        className="own"
        onSubmit={(e) => {
          e.preventDefault();
          if (!active.actions.addSpecialty(skill, typed)) return;
          setTyped("");
          // At the limit the box is off, which would drop the keyboard's place.
          if (owned.length + 1 >= specialtyLimit(skill, dots)) yours.current?.focus({ preventScroll: true });
        }}
      >
        <input ref={input} className="story-in" type="text" aria-label="Your own specialty" disabled={full} value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button type="submit" className="btn" disabled={full}>
          Add
        </button>
      </form>
    </Dialog>
  );
}
