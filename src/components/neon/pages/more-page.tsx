"use client";

import { useId, useState, type ChangeEvent } from "react";
import { APP_VERSION, CREDITS } from "@/config/site";
import { FORMAT_APP } from "@/lib/sheet/version";
import { withBase } from "@/lib/base-path";
import { STARTER_TEXT } from "@/lib/character/use-active-sheet";
import { downloadText } from "@/lib/download";
import { answerRenamed, exportFile, importText, type ImportResult, type PendingRename } from "@/lib/storage/import-file";
import { StorageError, createSheet, listSheets, removeSheet, type SheetSummary } from "@/lib/storage/sheets";
import { PageHead, type PageProps } from "../page-parts";
import { Card } from "../read-only";
import { useDiceSymbols } from "../use-dice-symbols";
import { useIncludeReceipts } from "../use-include-receipts";
import { useLockGuard } from "../use-lock-guard";

type Message = { kind: "error"; text: string } | { kind: "ok"; text: string; notes: string[] };

/** A small inline confirmation; role alertdialog so screen readers announce the question. */
function Ask({ question, children }: { question: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="card neon" role="alertdialog" aria-labelledby={id} style={{ marginTop: 12 }}>
      <p className="q" id={id}>
        {question}
      </p>
      <div className="acts" style={{ marginTop: 10 }}>
        {children}
      </div>
    </div>
  );
}

export function MorePage({ active }: PageProps) {
  const [sheets, setSheets] = useState(listSheets);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState<PendingRename | null>(null);
  const [deleting, setDeleting] = useState<SheetSummary | null>(null);
  const lockGuard = useLockGuard(active);
  const diceSymbols = useDiceSymbols();
  const includeReceipts = useIncludeReceipts();
  // No files in or out while spending experience (1.05): the session is one receipt, closed by switching it off.
  const spending = active.spending !== null;
  // Kept in state and re-read on every change: a plain listSheets() call in render
  // would be cached by the React Compiler and miss deletions.
  const refresh = () => setSheets(listSheets());
  const { sheet, actions } = active;

  function settle(r: ImportResult) {
    if (r.kind === "error") {
      setMessage({ kind: "error", text: r.message });
      return;
    }
    if (r.kind === "ask-renamed") {
      setPending(r);
      setMessage(null);
      return;
    }
    setPending(null);
    if (r.storageKey === active.storageKey) actions.reload();
    else actions.switchTo(r.storageKey);
    // An imported character starts locked (1.05).
    actions.setLocked(true);
    const now = listSheets().find((s) => s.storageKey === r.storageKey)?.name ?? "";
    setMessage({ kind: "ok", text: `${r.replaced ? "Replaced" : "Imported"} ${now}`, notes: r.warnings.map((w) => w.message) });
    refresh();
  }

  async function onImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    settle(importText(await file.text()));
  }

  function onExport() {
    const f = exportFile(active.text, sheet.name, { includeReceipts: includeReceipts.on });
    downloadText(f.filename, f.text, "text/yaml");
  }

  function onNew() {
    try {
      actions.switchTo(createSheet(STARTER_TEXT));
      // A new character starts locked (1.05), like an import.
      actions.setLocked(true);
      setMessage(null);
    } catch (e) {
      if (!(e instanceof StorageError)) throw e;
      setMessage({ kind: "error", text: e.reason === "quota" ? "Couldn't save: storage is full" : "Couldn't save: storage unavailable" });
    }
    refresh();
  }

  function onDelete(s: SheetSummary) {
    removeSheet(s.storageKey);
    setDeleting(null);
    if (s.storageKey === active.storageKey) actions.reload();
    refresh();
  }

  return (
    <>
      {lockGuard.dialog}
      <PageHead title="More" sub="Characters, files and the small print." />
      <div className="grid">
        <Card title="Characters" className="s7">
          <ul className="chars">
            {sheets.map((s) => {
              const current = s.storageKey === active.storageKey;
              return (
                <li key={s.storageKey} style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className={`chr${current ? " cur" : ""}`}
                    aria-current={current ? "true" : undefined}
                    disabled={!s.readable}
                    onClick={() => {
                      if (!current) actions.switchTo(s.storageKey);
                      refresh();
                    }}
                  >
                    <b>{s.name || "Unnamed"}</b>
                    <span>{!s.readable ? "Can't be read" : current ? "Playing now" : "Open this character"}</span>
                  </button>
                  <button type="button" className="btn ghost" aria-label={`Delete ${s.name}`} disabled={spending} onClick={() => setDeleting(s)}>
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
          {deleting && (
            <Ask question={`Delete ${deleting.name}?`}>
              <button type="button" className="btn" onClick={() => onDelete(deleting)}>
                Delete
              </button>
              <button type="button" className="btn ghost" onClick={() => setDeleting(null)}>
                Keep
              </button>
            </Ask>
          )}
          <div className="acts" style={{ marginTop: 12 }}>
            <button type="button" className="btn ghost" onClick={onNew}>
              New character
            </button>
            <a className="lnk" href={withBase("/character-template.yaml")} download="character.yaml">
              Download the template
            </a>
          </div>
        </Card>

        <Card title="Files" className="s5">
          <p className="hint">Kindred-Keeper {APP_VERSION} · opens character files marked `sheet: {FORMAT_APP}`</p>
          <div className="acts">
            <label className="btn" aria-disabled={spending || undefined} style={{ display: "inline-flex", alignItems: "center", opacity: spending ? 0.5 : undefined }}>
              Import .yaml
              <input type="file" accept=".yaml,.yml,text/yaml" className="sr" disabled={spending} onChange={onImport} />
            </label>
            <button type="button" className="btn ghost" disabled={spending} onClick={onExport}>
              Export .yaml
            </button>
          </div>
          {spending && <p className="hint">Finish spending experience first.</p>}
          <p className="hint">Your character always exports with every change saved, and with its receipts unless Include Receipts is off under Settings. Re-importing a file with the same id replaces that character, and opens it locked.</p>
          {message?.kind === "error" && (
            <p className="hint" role="alert" style={{ color: "var(--text)" }}>
              {message.text}
            </p>
          )}
          {message?.kind === "ok" && (
            <div role="status">
              <p className="hint">{message.text}</p>
              {message.notes.length > 0 && (
                <ul className="lst">
                  {message.notes.map((n, i) => (
                    <li key={i} className="note">
                      {n}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {pending && (
            <Ask question="Same character renamed, or a new one?">
              <span className="hint" style={{ flexBasis: "100%" }}>
                {pending.oldName} → {pending.newName}
              </span>
              <button type="button" className="btn" onClick={() => settle(answerRenamed(pending, "renamed"))}>
                Renamed
              </button>
              <button type="button" className="btn ghost" onClick={() => settle(answerRenamed(pending, "new"))}>
                New character
              </button>
            </Ask>
          )}
        </Card>

        <Card title="Editing" className="s12">
          <button type="button" className={`btn${active.locked ? "" : " ghost"}`} aria-pressed={active.locked} onClick={() => (active.locked ? actions.setLocked(false) : lockGuard.guard(() => actions.setLocked(true)))}>
            Lock editing
          </button>
          <p className="hint">
            {active.locked
              ? "Locked: Hunger, Health and Willpower damage, Humanity and stains still change and save at once. Dots, maximums, experience and clan are fixed."
              : "Unlocked: everything the app can edit is open, including dots, maximums, experience and the clan on Story. Lock it during play to keep the build safe."}
          </p>
        </Card>

        <Card title="Settings" className="s12">
          <button type="button" role="switch" aria-checked={diceSymbols.on} className="sw" onClick={diceSymbols.toggle}>
            <span className="sw-track" aria-hidden="true">
              <span className="sw-knob" />
            </span>
            Toggle Dice Symbols
          </button>
          <p className="hint">
            {diceSymbols.on
              ? "On: receipts show the dice symbols. Normal dice are black with white symbols; Hunger dice are off-white with red ones. A blank face is a failure."
              : "Off: receipts show each die as its number."}
          </p>
          <button type="button" role="switch" aria-checked={includeReceipts.on} className="sw" onClick={includeReceipts.toggle}>
            <span className="sw-track" aria-hidden="true">
              <span className="sw-knob" />
            </span>
            Include Receipts
          </button>
          <p className="hint">
            {includeReceipts.on
              ? "On: Export keeps this character's last 30 receipts in the file, so undo still works after an import."
              : "Off: Export leaves the receipts out of the file. They stay here."}
          </p>
        </Card>

        <Card title="Dark Pack" className="s12">
          <div className="legal">
            {/* Official Dark Pack logo, unaltered, from Paradox's WoD-Logos-and-Symbols pack (see public/dark-pack/README.md). */}
            {/* eslint-disable-next-line @next/next/no-img-element -- static export: next/image optimisation is off */}
            <img className="dp-logo" src={withBase("/dark-pack/dark-pack-logo.webp")} alt="Dark Pack logo" width={120} height={121} />
            <p className="notice" style={{ whiteSpace: "pre-line" }}>
              {CREDITS.darkPack.text}
            </p>
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            {CREDITS.powerList.text}{" "}
            <a href={CREDITS.powerList.url} target="_blank" rel="noreferrer">
              The wiki
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">
              The licence
            </a>
          </p>
          <p className="hint" style={{ marginTop: 12 }}>Kindred-Keeper version {APP_VERSION}</p>
        </Card>
      </div>
    </>
  );
}
