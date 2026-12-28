import type { ReactNode } from "react";
import { Card } from "./read-only";
import { useFold, type FoldKey } from "./use-fold";

/** A reference card that folds to its heading, remembered on this device (1.14). */
export function FoldCard({ title, hint, storageKey, className, children }: { title: string; hint: string; storageKey: FoldKey; className: string; children: ReactNode }) {
  const { open, toggle } = useFold(storageKey);
  const heading = (
    <button type="button" className="rtg" aria-expanded={open} onClick={toggle}>
      {title}
      <span className="chev" aria-hidden="true">
        {open ? "▾" : "▸"}
      </span>
    </button>
  );
  return (
    <Card title={heading} className={className} aside={<span className="hint">{hint}</span>}>
      {open && children}
    </Card>
  );
}
