"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { ConfirmRemove } from "./dialog";
import { Card } from "./read-only";
import type { Drafts } from "./use-drafts";

/** Story's convictions, each with its touchstone (1.13): added and removed while unlocked, spending included, for free. */
export function ConvictionsCard({ active, drafts }: { active: ActiveSheet; drafts: Drafts }) {
  const { sheet, locked, actions } = active;
  const draft = locked ? null : drafts.values.conviction;
  const first = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const asked = removing === null ? undefined : sheet.convictions[removing];

  return (
    <Card title="Convictions & Touchstones" file={locked} className="s12">
      {sheet.convictions.length === 0 ? (
        <p className="none">No convictions in your file yet.</p>
      ) : (
        <ul className="lst">
          {sheet.convictions.map((c, i) => (
            <li key={i}>
              <span className="n2">{c.conviction}</span>
              {c.touchstone ? (
                <span>
                  Touchstone: <b>{c.touchstone}</b>
                </span>
              ) : (
                <span className="none">No touchstone yet</span>
              )}
              {!locked && (
                <button type="button" className="btn ghost rm-btn" aria-label={`Remove ${c.conviction}`} onClick={() => setRemoving(i)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!locked && !draft && (
        <div className="choosers">
          <button
            type="button"
            className="btn"
            onClick={() => {
              flushSync(() => drafts.set("conviction", { conviction: "", touchstone: "" }));
              first.current?.focus();
            }}
          >
            Add a conviction
          </button>
        </div>
      )}
      {draft && (
        <form
          className="add-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.conviction.trim()) return first.current?.focus();
            actions.addConviction(draft.conviction, draft.touchstone);
            drafts.set("conviction", null);
          }}
        >
          <label>
            Conviction
            <input
              ref={first}
              className="story-in"
              type="text"
              placeholder="Never harm a child"
              value={draft.conviction}
              onChange={(e) => drafts.set("conviction", { ...draft, conviction: e.target.value })}
            />
          </label>
          <label>
            Touchstone (optional)
            <input
              className="story-in"
              type="text"
              placeholder="Ellie, my niece"
              value={draft.touchstone}
              onChange={(e) => drafts.set("conviction", { ...draft, touchstone: e.target.value })}
            />
          </label>
          <div className="choosers">
            <button type="submit" className="btn">
              Add
            </button>
            <button type="button" className="btn ghost" onClick={() => drafts.set("conviction", null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {removing !== null && asked && (
        <ConfirmRemove
          title="Remove this conviction?"
          detail="This removes it and its touchstone from your character file. Undo takes it back."
          onCancel={() => setRemoving(null)}
          onRemove={() => {
            actions.removeConviction(removing);
            setRemoving(null);
          }}
        >
          <p className="n2">{asked.conviction}</p>
        </ConfirmRemove>
      )}
    </Card>
  );
}
