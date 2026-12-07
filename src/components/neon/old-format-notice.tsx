"use client";

import { useId, useState } from "react";
import { downloadText } from "@/lib/download";
import { exportFile } from "@/lib/storage/import-file";
import { oldFormatSheets, removeOldFormatSheets } from "@/lib/storage/sheets";
import { FORMAT_MIN } from "@/lib/sheet/version";

/**
 * One-time notice for characters saved before the current format, which no longer open: download each one's text as a .yaml file,
 * then remove them from this device.
 */
export function OldFormatNotice() {
  const [entries, setEntries] = useState(oldFormatSheets);
  // Removing is permanent and the text may be the player's only copy, so it asks first.
  const [asking, setAsking] = useState(false);
  const id = useId();
  if (entries.length === 0) return null;
  const one = entries.length === 1;
  const names = entries.map((e) => e.name).join(", ");
  return (
    <section className="card neon" aria-labelledby={id} style={{ marginBottom: 14 }}>
      <h3 className="h" id={id}>
        Characters from before {FORMAT_MIN}
      </h3>
      <p className="hint">
        {one
          ? `1 saved character (${names}) uses the old format and no longer opens. Download it, copy it into the new template, then import it.`
          : `${entries.length} saved characters (${names}) use the old format and no longer open. Download each one, copy it into the new template, then import it.`}
      </p>
      <div className="acts" style={{ marginTop: 10 }}>
        {entries.map((e) => (
          <button
            key={e.storageKey}
            type="button"
            className="btn"
            onClick={() => {
              const f = exportFile(e.text, e.name, { includeReceipts: true });
              downloadText(f.filename, f.text, "text/yaml");
            }}
          >
            Download {e.name}
          </button>
        ))}
        {!asking && (
          <button type="button" className="btn ghost" onClick={() => setAsking(true)}>
            Remove them
          </button>
        )}
      </div>
      {asking && (
        <div className="acts" style={{ marginTop: 10 }}>
          <p className="hint">This deletes them from this device and can&apos;t be undone.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              removeOldFormatSheets();
              setEntries([]);
            }}
          >
            Remove for good
          </button>
          <button type="button" className="btn ghost" onClick={() => setAsking(false)}>
            Keep them
          </button>
        </div>
      )}
    </section>
  );
}
