"use client";

/**
 * Development-only slim bar (like the mock-ups' clan picker): previews another clan's colours and art without
 * touching the character file. Not rendered in production builds.
 */
import { resolveClan } from "@/lib/sheet/names";
import metrics from "@/lib/clan-logo-metrics.json";

const CLANS = Object.keys(metrics)
  .map((key) => ({ key, label: resolveClan(key).label }))
  .sort((a, b) => a.label.localeCompare(b.label));

export const SHOW_DEV_CLAN_BAR = process.env.NODE_ENV !== "production";

export function DevClanBar({ value, onChange }: { value: string | null; onChange(key: string | null): void }) {
  return (
    <div className="devbar">
      <label>
        Preview clan
        <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">From file</option>
          {CLANS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <span>dev only · doesn&apos;t change the file</span>
    </div>
  );
}

export const clanLabel = (key: string) => resolveClan(key).label;
