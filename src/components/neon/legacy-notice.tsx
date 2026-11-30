"use client";

import { useId, useState } from "react";
import { downloadText } from "@/lib/download";
import { clearLegacy, legacyEntries } from "@/lib/storage/sheets";

/**
 * One-time notice for characters saved by the old (Progeny JSON) version of the app:
 * download them as one JSON file, then dismiss to remove them from this device.
 */
export function LegacyNotice() {
  const [entries, setEntries] = useState(legacyEntries);
  const id = useId();
  if (entries.length === 0) return null;
  return (
    <section className="card neon" aria-labelledby={id} style={{ marginBottom: 14 }}>
      <h3 className="h" id={id}>
        Characters from the old format
      </h3>
      <p className="hint">
        {entries.length} character{entries.length === 1 ? "" : "s"} from the old format {entries.length === 1 ? "was" : "were"} found (
        {entries.map((e) => e.name).join(", ")}). Download them before they&apos;re removed.
      </p>
      <div className="acts" style={{ marginTop: 10 }}>
        <button
          type="button"
          className="btn"
          onClick={() => downloadText("kindredkeeper-old-characters.json", `[${entries.map((e) => e.json).join(",")}]`, "application/json")}
        >
          Download old data
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            clearLegacy();
            setEntries([]);
          }}
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}
