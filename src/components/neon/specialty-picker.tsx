"use client";

import { useRef, useState } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { keyWords } from "@/lib/sheet/names";
import { suggestionsFor, type Suggestion } from "@/lib/specialties/list";
import { Dialog } from "./dialog";

/** 1.13: one skill's specialties: remove those on the sheet, take a suggestion, or type one. It stays open to add several. */
export function SpecialtyPicker({ skill, active, onClose }: { skill: string; active: ActiveSheet; onClose(): void }) {
  const [typed, setTyped] = useState("");
  const yours = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const label = keyWords(skill);
  const owned = active.sheet.specialties[skill] ?? [];
  const { left, listed } = suggestionsFor(skill, owned);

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
      {!active.sheet.skills[skill] && <p className="hint">{label} has no dots yet.</p>}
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
            <button key={s.label} type="button" className="btn ghost" onClick={() => take(s)}>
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
          active.actions.addSpecialty(skill, typed);
          setTyped("");
        }}
      >
        <input ref={input} className="story-in" type="text" aria-label="Your own specialty" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button type="submit" className="btn">
          Add
        </button>
      </form>
    </Dialog>
  );
}
