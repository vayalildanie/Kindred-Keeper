import type { CSSProperties } from "react";
import { disciplineArtUrl } from "@/lib/discipline-art";

/**
 * A Discipline's Dark Pack symbol as neon: lit (clan colour, glowing) for a Discipline with dots, unlit (dark grey,
 * no glow) for one at 0. The traced SVG is a mask (`.dsm`); the glow comes from the wrapper (`.dsg`), the same way as
 * the clan symbol (`.mark-glow` / `.mark`). A Discipline the app doesn't know gets a plain diamond outline.
 */
export function DisciplineSymbol({ disc, lit, small }: { disc: string; lit: boolean; small?: boolean }) {
  const url = disciplineArtUrl(disc);
  const cls = ["dsg", url === null && "plain", small && "small"].filter(Boolean).join(" ");
  const style = url === null ? undefined : ({ "--disc": `url("${url}")` } as CSSProperties);
  return (
    <span className={cls} data-disc={disc} data-lit={lit ? "true" : "false"} aria-hidden="true">
      <i className="dsm" style={style} />
    </span>
  );
}
