"use client";

import { useId, useState } from "react";
import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { PREDATOR_TYPES, findPredatorType } from "@/lib/predators/list";
import { Card } from "./read-only";

export function PredatorTypeCard({ active }: { active: ActiveSheet }) {
  const { sheet, locked, spending } = active;
  const editable = !locked && spending === null;
  const thinBlood = sheet.clan.kind === "thin-blood";
  const matched = thinBlood ? null : findPredatorType(sheet.predatorType);
  const customName = !thinBlood && sheet.predatorType && !matched ? sheet.predatorType : null;
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const detailsId = useId();

  if (thinBlood) {
    return (
      <Card title="Predator Type" file className="s12">
        <p className="q none">Thin-bloods have no predator type.</p>
      </Card>
    );
  }

  return (
    <Card title="Predator Type" file={!editable} className="s12">
      {editable && (
        <div className="pred-pick">
          <select
            aria-label="Predator Type"
            value={matched ? matched.name : ""}
            onChange={(e) => active.actions.setPredatorType(e.target.value || null)}
          >
            <option value="" disabled={Boolean(customName)}>
              Choose a predator type
            </option>
            {PREDATOR_TYPES.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
          {sheet.predatorType && (
            <button type="button" className="btn ghost" onClick={() => active.actions.setPredatorType(null)}>
              Clear predator type
            </button>
          )}
        </div>
      )}

      {customName && (
        <p className={editable ? "hint" : "q"}>
          {editable ? (
            <>
              Imported custom type: <b>{customName}</b>
            </>
          ) : (
            customName
          )}
        </p>
      )}

      {!matched && !customName && !editable && <p className="q none">No predator type set.</p>}

      {matched && (
        <>
          <div className={`pline${dismissed ? " pred-dismissed" : ""}`}>
            <button
              type="button"
              className="pname pred-name"
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => {
                setDismissed(false);
                setOpen((v) => !v);
              }}
              onMouseEnter={() => setDismissed(false)}
              onFocus={() => setDismissed(false)}
              onBlur={() => {
                setOpen(false);
                setDismissed(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false);
                  setDismissed(true);
                }
              }}
            >
              {matched.name}
            </button>
            <section
              id={detailsId}
              aria-label="Creation reference — not applied"
              className={`pcard pred-ref${open ? "" : " shut"}`}
            >
              <h4 className="pc-k">Creation reference — not applied</h4>
              <ul className="pred-list">
                {matched.specialties.map((s) => (
                  <li key={`sp:${s}`}>Specialty: {s}</li>
                ))}
                {matched.disciplines.map((d) => (
                  <li key={`di:${d}`}>Discipline: {d}</li>
                ))}
                {matched.other_changes.map((c) => (
                  <li key={`oc:${c}`}>{c}</li>
                ))}
                {(matched.notes ?? []).map((n) => (
                  <li key={`nt:${n}`}>{n}</li>
                ))}
              </ul>
            </section>
          </div>
          <p className="q">{matched.description}</p>
          <p className="pred-hunt">
            <b>Hunting:</b>{" "}
            {matched.hunting_rolls.length > 0 ? (
              matched.hunting_rolls.map((r, i) => (
                <span key={r.pool}>
                  {i > 0 ? " · " : ""}
                  <b>{r.pool}</b> — {r.use}
                </span>
              ))
            ) : (
              <span>{matched.hunting_note}</span>
            )}
          </p>
        </>
      )}
    </Card>
  );
}
