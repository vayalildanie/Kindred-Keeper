"use client";

import { useId, useState, type ChangeEvent } from "react";
import { APP_VERSION, CREDITS } from "@/config/site";
import { FORMAT_APP } from "@/lib/sheet/version";
import { withBase } from "@/lib/base-path";
import { STARTER_TEXT } from "@/lib/character/use-active-sheet";
import { downloadText } from "@/lib/download";
import { answerRenamed, exportFile, importText, type ImportResult, type PendingRename } from "@/lib/storage/import-file";
import { StorageError, createSheet, listSheets, removeSheet, type SheetSummary } from "@/lib/storage/sheets";
import { FoldCard } from "../fold-card";
import { PageHead, type PageProps } from "../page-parts";
import { Card } from "../read-only";
import { useDiceSymbols } from "../use-dice-symbols";
import { useFileNotes } from "../use-file-notes";
import { useOdds } from "../use-odds";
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

function CommandSection({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section className="ckey-sec" aria-labelledby={id}>
      <h4 className="sub ckey-h" id={id}>
        {title}
      </h4>
      {children}
    </section>
  );
}

function CommandKeyCard() {
  return (
    <FoldCard title="Command Key" hint="every command, with examples" storageKey="kk.commandKey" className="s12 ckey">
      <div className="ckey-grid">
        <CommandSection title="Dice Rolling">
          <div className="ckey-ex">
            <code>(dex, stealth)</code>
            <code>(dex, stealth) diff 3</code>
            <code>(dex, stealth, -2) diff 1</code>
            <code>(6)</code>
            <code>(cha, dominate)</code>
            <code>(dex, stealth) bs + diff 2</code>
            <code>(dex, stealth) specialty + bs + diff 2</code>
          </div>
          <p className="hint">
            Wrap every dice pool in parentheses and separate traits or numbers inside with commas. Modifiers sit outside <code>)</code>, joined by <code>+</code> when you use more than one.
          </p>
          <p className="hint">
            A live <b>About to roll</b> preview appears as soon as both parentheses wrap a valid pool, even without <code>diff</code>. Adding <code>specialty</code> grants +1 die when a skill in the pool has a specialty on your sheet, and is refused otherwise.
          </p>
        </CommandSection>

        <CommandSection title="Rouse Rolls">
          <div className="ckey-ex">
            <code>rouse</code>
            <code>r</code>
            <code>rouse 2</code>
            <code>(dex, stealth) rouse</code>
          </div>
          <p className="hint">
            Type <code>rouse</code> (or <code>r</code>) for one die, or <code>rouse 2</code> up to 3 dice at once. Each die showing 1–5 raises Hunger by 1 (up to 5); 6–10 holds Hunger steady. Failing a check while already at Hunger 5 warns of frenzy risk.
          </p>
          <p className="hint">
            Writing <code>(dex, stealth) rouse</code> adds a non-rolling Rouse reminder to the roll receipt instead of rolling the check for you.
          </p>
        </CommandSection>

        <CommandSection title="Blood Surge Rolls">
          <div className="ckey-ex">
            <code>bs</code>
            <code>bloodsurge</code>
            <code>(dex, stealth) bs</code>
            <code>(dex, stealth) specialty + bs + diff 2</code>
          </div>
          <p className="hint">
            Standalone <code>bs</code> / <code>bloodsurge</code> rolls 1 Rouse check right away and queues your Blood Potency bonus dice for the next pool roll, showing them in the <b>About to roll</b> preview. Inline <code>(dex, stealth) bs</code> or <code>(dex, stealth) specialty + bs + diff 2</code> previews those bonus dice first, then rolls the 1 Rouse check, updates Hunger, and rolls the surged pool in one command.
          </p>
          <p className="hint">
            Surge bonus by Blood Potency: <code>BP 0: +1</code> · <code>BP 1–2: +2</code> · <code>BP 3–4: +3</code> · <code>BP 5–6: +4</code> · <code>BP 7–8: +5</code> · <code>BP 9–10: +6</code>.
          </p>
        </CommandSection>

        <CommandSection title="Willpower Rolls">
          <div className="ckey-ex">
            <code>willpower</code>
            <code>wp</code>
            <code>willpower 2 4 6</code>
          </div>
          <p className="hint">
            Type <code>willpower</code> (or <code>wp</code>) to re-roll up to 3 failed normal dice from your latest roll (the highest, if more than 3 failed). To choose them yourself, add up to 3 dice numbers: <code>willpower 2 4 6</code> re-rolls three dice, <code>willpower 4</code> only one. The Willpower chip writes the suggested numbers for you, ready to change.
          </p>
          <p className="hint">
            Spending Willpower marks 1 superficial Willpower damage, never touches Hunger dice (marked <code>!</code>), is allowed once per roll, and is refused when Willpower is Impaired (no undamaged boxes left).
          </p>
        </CommandSection>

        <CommandSection title="Hunger">
          <div className="ckey-ex">
            <code>hunger 3</code>
            <code>hunger +1</code>
            <code>hunger -1</code>
            <code>feed</code>
            <code>feed 2</code>
          </div>
          <p className="hint">
            Type <code>hunger 3</code> to set Hunger directly (0 to 5), or <code>hunger +1</code> / <code>hunger -1</code> to change it. On Core, tap a Hunger bar to set it; tapping the top lit bar lowers it by 1.
          </p>
          <p className="hint">
            Feeding relieves Hunger one point at a time: <code>feed</code> (or Core&apos;s <b>Feed −1</b> button) lowers it by 1, and <code>feed 2</code> lowers it by 2. Hunger never drops below 0; failed Rouse checks raise it again.
          </p>
        </CommandSection>

        <CommandSection title="Humanity">
          <div className="ckey-ex">
            <code>stain</code>
            <code>stain 2</code>
            <code>stain -1</code>
            <code>humanity 6</code>
            <code>remorse</code>
          </div>
          <p className="hint">
            <b>Stains:</b> <code>stain</code> adds 1, <code>stain 2</code> adds 2 and <code>stain -1</code> removes 1. Stains fill the empty Humanity boxes from the right and never cover lit ones. On Core, tap an empty box to add stains.
          </p>
          <p className="hint">
            <b>Setting Humanity:</b> <code>humanity 6</code> sets the rating (0 to 10); stains that no longer fit are dropped. On Core, tap a lit box or use the steppers.
          </p>
          <p className="hint">
            <b>Remorse:</b> with stains at the end of a session, type <code>remorse</code>. It rolls one normal die per empty Humanity box (at least 1, never Hunger dice). Any success keeps your Humanity; no success costs 1 Humanity. The stains are cleared either way, and with no stains the check is refused.
          </p>
        </CommandSection>

        <CommandSection title="Earning XP">
          <div className="ckey-ex">
            <code>xp +3</code>
            <code>xp 3</code>
            <code>help</code>
            <code>?</code>
          </div>
          <p className="hint">
            Type <code>xp +3</code> (or <code>xp 3</code>) to add experience your Storyteller awards, up to 100 at a time. It runs while locked, like every command, and adds to earned experience, never to spent.
          </p>
          <p className="hint">
            To spend it, unlock editing and turn on <b>Spend experience</b> on Advance; each raise is charged as you make it.
          </p>
          <p className="hint">
            <code>help</code> (or <code>?</code>) lists every command in a receipt.
          </p>
        </CommandSection>

        <CommandSection title="Healing Damage">
          <div className="ckey-ex">
            <code>dmg 2</code>
            <code>dmg 1 agg</code>
            <code>dmg 1 agg wp</code>
            <code>mend</code>
            <code>mend 3</code>
            <code>mend agg</code>
            <code>rest</code>
            <code>rest 2</code>
            <code>rest agg</code>
          </div>
          <p className="hint">
            <b>Taking damage:</b> <code>dmg 2</code> marks 2 superficial Health; add <code>agg</code> for aggravated and <code>wp</code> for Willpower (<code>dmg 1 agg wp</code>). Superficial damage past a full track turns boxes aggravated.
          </p>
          <p className="hint">
            <b>Mend (Health, set by Blood Potency):</b> each <code>mend</code> makes 1 Rouse check and heals superficial Health by your Blood Potency; <code>mend 3</code> mends up to 3 times in one go. Health per mend: <code>BP 0–1: 1</code> · <code>BP 2–3: 2</code> · <code>BP 4–7: 3</code> · <code>BP 8–9: 4</code> · <code>BP 10: 5</code>. <code>mend agg</code> spends 3 Rouse checks to mend 1 aggravated Health; run it again for more.
          </p>
          <p className="hint">
            <b>Rest (Willpower, set by Composure or Resolve):</b> <code>rest</code> recovers superficial Willpower equal to the higher of Composure or Resolve; <code>rest 2</code> recovers exactly 2. <code>rest agg</code> recovers 1 aggravated Willpower. Resting rolls no dice.
          </p>
        </CommandSection>
      </div>
    </FoldCard>
  );
}

export function MorePage({ active }: PageProps) {
  const [sheets, setSheets] = useState(listSheets);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState<PendingRename | null>(null);
  const [deleting, setDeleting] = useState<SheetSummary | null>(null);
  const lockGuard = useLockGuard(active);
  const diceSymbols = useDiceSymbols();
  const odds = useOdds();
  const fileNotes = useFileNotes();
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
              {fileNotes.on && message.notes.length > 0 && (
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
          <button type="button" role="switch" aria-checked={odds.on} className="sw" onClick={odds.toggle}>
            <span className="sw-track" aria-hidden="true">
              <span className="sw-knob" />
            </span>
            Calculate the odds
          </button>
          <p className="hint">
            {odds.on
              ? "On: About to Roll shows your chances out of 100 when the roll has a difficulty."
              : "Off: About to Roll shows the dice only."}
          </p>
          <button type="button" role="switch" aria-checked={fileNotes.on} className="sw" onClick={fileNotes.toggle}>
            <span className="sw-track" aria-hidden="true">
              <span className="sw-knob" />
            </span>
            Notes on Your File
          </button>
          <p className="hint">
            {fileNotes.on
              ? "On: Core, Powers and Story list anything in the file that doesn't fit the rules."
              : "Off: these notes are hidden on this device, for every character. A file that can't be opened still says why."}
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

        <CommandKeyCard />
      </div>
    </>
  );
}
