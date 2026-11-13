"use client";

import { RollPanel } from "@/components/dice/roll-panel";
import type { ProgenyDocument } from "@/lib/progeny/types.generated";

const DEFAULT_POOL = 5;

export function RollScreen({ doc }: { doc: ProgenyDocument }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="mb-3 font-[family-name:var(--font-display)] text-lg tracking-wide text-clan-text">Roll</h2>
      <RollPanel initialPool={DEFAULT_POOL} hunger={doc.ephemeral?.hunger ?? 0} />
    </section>
  );
}
