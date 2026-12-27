"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { useDocumentClan } from "@/components/shell/use-document-clan";
import { useActiveSheet } from "@/lib/character/use-active-sheet";
import { withBase } from "@/lib/base-path";
import { clanLogo } from "@/lib/clan-art";
import { clanCssKey } from "@/lib/clans";
import { diceArtVars } from "@/lib/dice-art";
import { addDiff, addTrait, diffNumber, planPool, QUICK_POOLS, type PoolPlan } from "@/lib/rules/command";
import { poolOdds } from "@/lib/rules/odds";
import { lastRollFrom } from "@/lib/rules/receipt-entry";
import { previewWillpower, suggestWillpower, willpowerOdds } from "@/lib/rules/willpower";
import { CommandBar, type Chip } from "./command-bar";
import { DevClanBar, SHOW_DEV_CLAN_BAR, clanLabel } from "./dev-clan-bar";
import { DiceKey } from "./dice-key";
import { DicePreview, REFUSAL_ID } from "./dice-preview";
import { OldFormatNotice } from "./old-format-notice";
import { PAGES, ReceiptsToggle, type PageKey, type PageProps } from "./page-parts";
import { AdvancePage } from "./pages/advance-page";
import { CorePage } from "./pages/core-page";
import { MorePage } from "./pages/more-page";
import { PowersPage } from "./pages/powers-page";
import { StoryPage } from "./pages/story-page";
import { MiniReceipt } from "./receipt";
import { ReceiptList } from "./receipt-list";
import { useRailOpen } from "./use-rail-open";
import { hasSideColumn, useReceiptsOpen } from "./use-receipts-open";
import { useDrafts } from "./use-drafts";
import { useDiceSymbols } from "./use-dice-symbols";
import { useOdds } from "./use-odds";
import { useReceiptFocus } from "./use-receipt-focus";
import { useRollLog } from "./use-roll-log";
import { useLockGuard } from "./use-lock-guard";

const VIEWS: Record<PageKey, (p: PageProps) => React.ReactNode> = {
  core: CorePage,
  powers: PowersPage,
  story: StoryPage,
  advance: AdvancePage,
  more: MorePage,
};

const FLASH_MS = 900;

/** The header chip while spending experience: what's left, or how far over. */
function spendingChip(x: { earned: number; spent: number }): string {
  const left = x.earned - x.spent;
  return left < 0 ? `Spending XP · ${-left} over` : `Spending XP · ${left} left`;
}

/** The Neon Nocturne app: top command bar, page rail, page, receipts column. */
export function NeonShell() {
  const active = useActiveSheet();
  const log = useRollLog(active);
  const receipts = useReceiptsOpen({ spending: active?.spending != null });
  const rail = useRailOpen();
  const focus = useReceiptFocus(log.entries, receipts.hidden);
  const diceSymbols = useDiceSymbols();
  const showOdds = useOdds().on;
  const lockGuard = useLockGuard(active);
  const drafts = useDrafts(active?.storageKey ?? null);
  const [page, setPage] = useState<PageKey>("core");
  const [command, setCommand] = useState("");
  const [flash, setFlash] = useState<PoolPlan | null>(null);
  const [previewClan, setPreviewClan] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const inputRef = useRef<HTMLInputElement | null>(null);

  const clanKey = previewClan ?? active?.sheet.clan.key ?? null;
  useDocumentClan(clanCssKey(clanKey));
  useEffect(() => () => clearTimeout(flashTimer.current), []);

  if (active === null) return <div className="app" aria-busy="true" />;
  const { sheet } = active;
  const hunger = sheet.tracking.hunger;

  // Unlocked there is no command line, so nothing typed is about to roll.
  const typedPlan = active.locked && command.trim() ? planPool(command, sheet, log.surge) : null;
  const plan = typedPlan ?? flash;
  const lastRoll = lastRollFrom(sheet.receipts);
  const typedWillpower = active.locked ? previewWillpower(command, sheet, lastRoll) : null;
  const typedOdds = typedWillpower ? willpowerOdds(typedWillpower) : typedPlan && poolOdds(typedPlan, hunger);

  /** Wide screens: a folded receipts column comes back when a command runs. Phones keep the fold. */
  function runLogged(input: string) {
    log.run(input);
    if (hasSideColumn()) receipts.show();
  }

  function run(input: string) {
    runLogged(input);
    setCommand("");
  }

  function runChip(input: string) {
    const p = planPool(input, sheet, log.surge);
    runLogged(input);
    clearTimeout(flashTimer.current);
    setFlash(p);
    if (p) flashTimer.current = setTimeout(() => setFlash(null), FLASH_MS);
  }

  /** Writes the line at once, focuses it, and selects the part given (typing then replaces it). */
  function writeCommand(next: string, select?: { start: number; end: number } | null) {
    flushSync(() => setCommand(next));
    const el = inputRef.current;
    el?.focus({ preventScroll: true });
    if (select) el?.setSelectionRange(select.start, select.end);
  }

  function addToCommand(name: string) {
    // Unlocked (1.05) there is no command line to add to.
    if (!active?.locked) return;
    // A number the Diff chip left selected stays selected, so it can still be typed over after picking traits.
    const el = inputRef.current;
    const at = diffNumber(command);
    const selected = at !== null && el?.selectionStart === at.start && el.selectionEnd === at.end;
    const next = addTrait(command, name);
    writeCommand(next, selected ? diffNumber(next) : null);
  }

  const withDiff = addDiff(command);
  function addDifficulty() {
    if (withDiff !== null) writeCommand(withDiff, diffNumber(withDiff));
  }

  /** The first press writes the suggested dice, never rolling (owner, v1.12); the next one runs the line as it stands. */
  function pressWillpower() {
    if (typedWillpower) return run(command);
    const s = suggestWillpower(lastRoll, sheet.tracking.willpower);
    writeCommand(s.value, s);
  }

  const chips: Chip[] = [
    { label: "Diff", command: "diff", hot: true, dim: withDiff === null, onPress: addDifficulty },
    { label: "Blood Surge", command: "bs", hot: true },
    { label: "Willpower", command: "willpower", hot: true, on: typedWillpower !== null, onPress: pressWillpower },
    { label: "Rouse", command: "rouse", hot: true },
    ...QUICK_POOLS.map((p) => ({ label: p, command: p })),
    { label: "reroll", command: "reroll", gapBefore: true },
    { label: "undo", command: "undo" },
    { label: "redo", command: "redo" },
    { label: "clear", command: "clear" },
    { label: "help", command: "help" },
  ];
  const latest = log.entries[0];
  const View = VIEWS[page];

  return (
    <>
      {lockGuard.dialog}
      {SHOW_DEV_CLAN_BAR && (
        <DevClanBar value={previewClan} onChange={setPreviewClan} />
      )}
      <div className={`app${rail.open ? "" : " nfold"}${receipts.open ? "" : " rfold"}${diceSymbols.on ? " dsym" : ""}`} style={diceArtVars() as CSSProperties}>
        <header className="top">
          <h1 className="sr">KindredKeeper</h1>
          <div className="who">
            <ClanBadge clanKey={clanKey} />
            <div>
              <div className="nm">{sheet.name}</div>
              <div className="meta">
                <span data-clan-name="">
                  {previewClan
                    ? `${clanLabel(previewClan)} (preview)`
                    : sheet.clan.label}
                </span>
                {sheet.predatorType && ` · ${sheet.predatorType}`}
                {sheet.generation !== null && ` · Gen ${sheet.generation}`}
              </div>
            </div>
          </div>
          <CommandBar
            value={command}
            onChange={setCommand}
            onRun={run}
            onChip={runChip}
            history={log.history}
            chips={chips}
            sheet={sheet}
            inputRef={inputRef}
            describedBy={typedWillpower?.ok === false ? REFUSAL_ID : undefined}
            locked={active.locked}
            onLock={() => lockGuard.guard(() => active.actions.setLocked(true))}
          />
          {active.spending && (
            <button
              type="button"
              className="chip hot xpchip"
              onClick={() => {
                setPage("advance");
                window.scrollTo?.(0, 0);
              }}
            >
              {spendingChip(sheet.tracking.experience)}
            </button>
          )}
          <div className="hm">
            <span className="hl">Hunger</span>
            <b>{hunger}</b>
            <span
              className="hp"
              role="img"
              aria-label={`Hunger ${hunger} of 5`}
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <i key={i} className={i <= hunger ? "on" : ""} />
              ))}
            </span>
          </div>
        </header>

        <nav className="rail" aria-label="Pages">
          <button
            type="button"
            className="rail-t"
            aria-label="Page names"
            aria-expanded={rail.open}
            title={rail.open ? "Hide page names" : "Show page names"}
            onClick={rail.toggle}
          >
            <span aria-hidden="true">{rail.open ? "‹" : "›"}</span>
          </button>
          {PAGES.map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              aria-current={key === page ? "page" : undefined}
              onClick={() => {
                setPage(key);
                window.scrollTo?.(0, 0);
              }}
            >
              <span className="ic" aria-hidden="true">
                {icon}
              </span>
              <span className="lb">{label}</span>
            </button>
          ))}
          <RailSign clanKey={clanKey} />
        </nav>

        <main className="main" id="screen-panel">
          {active.saveState === "unsaved" && (
            <p className="notice" role="status">
              Not saved — storage unavailable
            </p>
          )}
          {active.editError && (
            <p className="notice" role="status">
              {active.editError}
            </p>
          )}
          <OldFormatNotice />
          <View
            active={active}
            log={log}
            addToCommand={addToCommand}
            runCommand={run}
            receipts={receipts}
            focus={focus}
            diceSymbols={diceSymbols.on}
            drafts={drafts}
          />
        </main>

        {!receipts.open && !receipts.hidden && (
          <button type="button" className="rtab" onClick={receipts.toggle}>
            <span aria-hidden="true">◂ </span>Show receipts
          </button>
        )}
        <aside className="log" aria-label="Roll results">
          <div className="lh">
            <h2 className="h">
              <ReceiptsToggle {...receipts} />
            </h2>
            {receipts.open && latest && (
              <button
                type="button"
                className="lnk"
                onClick={() => run("clear")}
              >
                Clear
              </button>
            )}
          </div>
          {receipts.hidden ? null : !receipts.open ? (
            latest && <MiniReceipt e={latest} />
          ) : (
            <>
            <p className="hint">
              try: <code>(dex, stealth) diff 3</code> · <code>bs</code> ·{" "}
              <code>rouse</code> · <code>help</code>
              <br />
              Press <kbd>/</kbd> to focus the command bar.
            </p>
            <div className="legend" aria-hidden="true">
              <span className="t ok" data-face="success"><span className="tv">7</span></span>normal&nbsp;
              <span className="t h ok" data-face="success"><span className="tv">7</span></span>hunger
            </div>
            {latest || log.notice ? (
              <ReceiptList entries={log.entries} focus={focus} limit={10} freshId={latest?.id} notice={log.notice} />
            ) : (
              <div className="empty">
                No receipts yet.
                <br />
                Type a roll in the bar above.
                <DiceKey symbols={diceSymbols.on} />
              </div>
            )}
            </>
          )}
        </aside>

        <DicePreview
          plan={plan}
          willpower={typedWillpower}
          odds={showOdds ? typedOdds : null}
          label={typedPlan || typedWillpower ? "About to roll" : "Rolling"}
          onClear={typedPlan || typedWillpower ? () => writeCommand("") : undefined}
        />
        <p className="sr" aria-live="polite">
          {latest?.text ?? ""}
        </p>
      </div>
    </>
  );
}

/**
 * The header badge: the clan's symbol (public/clan-art/<key>-icon.svg, traced by scripts/trace-clan-art.mjs) used as a
 * stencil and lit in the clan colour, or "KK" for a clan the app doesn't know.
 */
function ClanBadge({ clanKey }: { clanKey: string | null }) {
  const known = clanCssKey(clanKey) !== null;
  return (
    <span className="logo" aria-hidden="true">
      {known ? (
        <span className="mark-glow">
          <i
            className="mark"
            style={
              {
                "--mark": `url("${withBase(`/clan-art/${clanKey}-icon.svg`)}")`,
              } as React.CSSProperties
            }
          />
        </span>
      ) : (
        "KK"
      )}
    </span>
  );
}

/** The rail's upright sign: the clan's traced logo lit like the badge (it shrinks in short windows), or "Open all night" without one. */
function RailSign({ clanKey }: { clanKey: string | null }) {
  const logo = clanLogo(clanKey);
  if (!logo) {
    return (
      <span className="sig" aria-hidden="true">
        Open all night
      </span>
    );
  }
  const size = {
    "--lw": `${logo.width.toFixed(1)}px`,
    "--lh": `${logo.height.toFixed(1)}px`,
    "--ar": (logo.width / logo.height).toFixed(4),
  } as React.CSSProperties;
  return (
    <span className="sig sig-logo" aria-hidden="true" style={size}>
      <span className="mark-glow">
        <i
          className="mark"
          style={{ "--mark": `url("${logo.url}")` } as React.CSSProperties}
        />
      </span>
    </span>
  );
}
