"use client";

import type { ActiveSheet } from "@/lib/character/use-active-sheet";
import { GENERATIONS, THIN_BLOOD_GENERATIONS, bloodPotencyLimits, limitsText, ordinal } from "@/lib/sheet/limits";
import { Card } from "./read-only";

/** 1.14: the generation on Powers, the Blood Potency it allows, and (in ordinary editing) the list that changes it. */
export function GenerationCard({ active }: { active: ActiveSheet }) {
  const { sheet, locked, spending, actions } = active;
  const { generation, clan } = sheet;
  const thin = clan.kind === "thin-blood";
  const choices = thin ? THIN_BLOOD_GENERATIONS : GENERATIONS;
  return (
    <Card title="Generation" className="s8 gen">
      <div className="gen-row">
        <b className="big">{generation === null ? "Not set" : ordinal(generation)}</b>
        <div>
          {(generation !== null || thin) && (
            <p className="gen-l">
              Blood Potency <b>{limitsText(bloodPotencyLimits(sheet))}</b>
            </p>
          )}
          <p className="hint">
            {thin
              ? "Thin-bloods always have Blood Potency 0."
              : generation === null
                ? "Blood Potency has no limit until a generation is set."
                : "Set by generation."}
          </p>
        </div>
      </div>
      {!locked && spending === null && (
        <div className="clan-pick">
          <select
            aria-label="Generation"
            value={generation ?? ""}
            onChange={(e) => actions.setGeneration(e.target.value === "" ? null : Number(e.target.value))}
          >
            <option value="">Not set</option>
            {generation !== null && !choices.includes(generation) && (
              <option value={generation}>{`${ordinal(generation)} · outside the thin-blood range`}</option>
            )}
            {choices.map((g) => (
              <option key={g} value={g}>
                {`${ordinal(g)} · Blood Potency ${limitsText(bloodPotencyLimits({ clan, generation: g }))}`}
              </option>
            ))}
          </select>
        </div>
      )}
      {!locked && spending !== null && <p className="hint">Finish spending experience to change generation.</p>}
    </Card>
  );
}
