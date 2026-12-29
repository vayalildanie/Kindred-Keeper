import { useId, type ReactNode } from "react";
import type { Warning } from "@/lib/sheet/types";
import { useFileNotes } from "./use-file-notes";

/** A card whose heading names it as a region (so pages are navigable by heading). */
export function Card({ title, className = "", file, aside, children }: { title: ReactNode; className?: string; file?: boolean; aside?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className={`card ${file ? "file " : ""}${className}`} aria-labelledby={id}>
      <div className="ch">
        <h3 className="h" id={id}>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Pips({ value, of = 5 }: { value: number; of?: number }) {
  return (
    <span className="pips" role="img" aria-label={`${value} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < value ? "on" : ""} />
      ))}
    </span>
  );
}

export const dotsText = (n: number) => `${n} ${n === 1 ? "dot" : "dots"}`;

/** Only the dots held, for what isn't counted out of 5: advantages and flaws (1.14). */
export function OwnDots({ value }: { value: number }) {
  if (value === 0) return <span className="hint own-none">0 dots</span>;
  return (
    <span className="pips own-dots" role="img" aria-label={dotsText(value)}>
      {Array.from({ length: value }, (_, i) => (
        <i key={i} className="on" />
      ))}
    </span>
  );
}

/** Anything the reader warned about, in plain words. Nothing when there are no warnings, or when More turns the notes off (2.0). */
export function FileNotes({ warnings }: { warnings: Warning[] }) {
  const notes = useFileNotes();
  if (!notes.on || warnings.length === 0) return null;
  return (
    <Card title="Notes on your file" className="s12">
      <ul className="lst">
        {warnings.map((w, i) => (
          <li key={i}>
            <span className="n2">{w.message}</span>
            {w.line !== null && <span className="tag later">line {w.line}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** An extra section's value as written: text, a list, or name/value rows. */
export function PlainValue({ value }: { value: unknown }): ReactNode {
  if (value === null || value === undefined) return <p className="q none">empty</p>;
  if (Array.isArray(value)) {
    return (
      <ul className="lst">
        {value.map((v, i) => (
          <li key={i}>{typeof v === "object" && v !== null ? <PlainValue value={v} /> : String(v)}</li>
        ))}
      </ul>
    );
  }
  if (typeof value === "object") {
    return (
      <ul className="lst">
        {Object.entries(value as Record<string, unknown>).map(([k, v]) => (
          <li key={k}>
            <span className="n2">{k}</span>
            {typeof v === "object" && v !== null ? <PlainValue value={v} /> : <span>{String(v)}</span>}
          </li>
        ))}
      </ul>
    );
  }
  return <p className="q">{String(value)}</p>;
}
