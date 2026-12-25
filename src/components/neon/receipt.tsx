import { dieFace, rouseFace } from "@/lib/dice-art";
import type { Die } from "@/lib/rules/dice";
import type { TimedEntry } from "./use-roll-log";

/** The receipt style class and word for a roll entry. */
export function rollResult(e: TimedEntry): { cls: string; word: string } {
  const s = e.summary!;
  switch (s.outcome) {
    case "critical":
      return { cls: "r-critical", word: s.label };
    case "messy-critical":
      return { cls: "r-messy", word: "Messy critical" };
    case "success":
      return { cls: "r-win", word: "Win" };
    case "bestial-failure":
      return { cls: "r-bestial", word: "Bestial" };
    case "failure":
      return s.successes === 0 ? { cls: "r-total-fail", word: "Total fail" } : { cls: "r-fail", word: "Fail" };
    default:
      return s.successes > 0 ? { cls: "r-success", word: "Success" } : { cls: "r-total-fail", word: "No successes" };
  }
}

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** One die. `n` is its number among the normal dice (for `willpower 2 4 6`); Hunger dice have none. */
function Tile({ d, n }: { d: Die; n?: number }) {
  const cls = ["t", d.hunger && "h", d.surge && "s", d.value >= 6 && "ok", d.value === 10 && "ten", d.hunger && d.value === 1 && "one"].filter(Boolean).join(" ");
  return (
    <span className={cls} data-face={dieFace(d.value, d.hunger)}>
      <span className="tv">{d.value}</span>
      {n !== undefined && <small>{n}</small>}
    </span>
  );
}

/** The receipt's heading; with `onDismiss` it is a button that folds the receipt back to its one line. */
function Top({ e, onDismiss }: { e: TimedEntry; onDismiss?: () => void }) {
  const inner = (
    <>
      <span className="rc-in">› {e.input}</span>
      <span>
        No.{String(e.id).padStart(4, "0")} · {time(e.time)}
      </span>
    </>
  );
  return onDismiss ? (
    <button type="button" className="rc-top" aria-expanded={true} onClick={onDismiss}>
      {inner}
    </button>
  ) : (
    <div className="rc-top">{inner}</div>
  );
}

export function Receipt({ e, fresh, onDismiss }: { e: TimedEntry; fresh?: boolean; onDismiss?: () => void }) {
  const c = `rc${fresh ? " new" : ""}`;
  if (e.kind === "roll" && e.roll && e.summary) {
    const { cls, word } = rollResult(e);
    const normal = e.roll.dice.filter((d) => !d.hunger);
    const hunger = e.roll.dice.filter((d) => d.hunger);
    const mark = (d: Die) => (d.surge ? " (Blood Surge)" : "");
    const label = `Normal dice: ${normal.map((d, i) => `${i + 1} is ${d.value}${mark(d)}`).join(", ") || "none"}. Hunger dice: ${hunger.map((d) => `${d.value}${mark(d)}`).join(", ") || "none"}.`;
    return (
      <article className={`${c} ${cls}`}>
        <Top e={e} onDismiss={onDismiss} />
        <div className="rc-pool">
          {e.parts?.join(" + ")} = <b>{e.roll.dice.length}</b> dice
          {e.roll.difficulty > 0 && (
            <>
              {" "}
              · difficulty <b>{e.roll.difficulty}</b>
            </>
          )}
          {e.roll.rerolled && (
            <>
              {" "}
              · <b>re-roll</b>
              {e.rerollOf !== undefined && <> of No.{String(e.rerollOf).padStart(4, "0")}</>}
            </>
          )}
        </div>
        {e.rouse && (
          <div className="rc-bs">
            {e.rouse.dice.map((d, i) => (
              <span
                key={i}
                className={`t r${d <= 5 ? " h" : " ok"}`}
                data-face={rouseFace(d)}
                role="img"
                aria-label={`Blood Surge Rouse die: ${d}`}
              >
                <span className="tv">{d}</span>
              </span>
            ))}
            <span>
              Blood Surge Rouse ·{" "}
              {/frenzy/i.test(e.text) || (e.rouse.hungerBefore >= 5 && e.rouse.dice.some((d) => d <= 5)) ? (
                <>
                  Hunger <b>{e.rouse.hungerAfter}</b> · frenzy risk
                </>
              ) : e.rouse.hungerAfter > e.rouse.hungerBefore ? (
                <>
                  Hunger {e.rouse.hungerBefore} → <b>{e.rouse.hungerAfter}</b>
                </>
              ) : (
                <>
                  Hunger holds at <b>{e.rouse.hungerAfter}</b>
                </>
              )}
            </span>
          </div>
        )}
        <div className="tiles" role="img" aria-label={label}>
          {normal.map((d, i) => (
            <Tile key={`n${i}`} d={d} n={i + 1} />
          ))}
          {normal.length > 0 && hunger.length > 0 && <span className="sep" />}
          {hunger.map((d, i) => (
            <Tile key={`h${i}`} d={d} />
          ))}
        </div>
        <div className="out">
          <span className="n">
            {e.summary.successes}
            <small>success{e.summary.successes === 1 ? "" : "es"}</small>
          </span>
          <span className="w">{word}</span>
        </div>
        <p className="rc-txt">{e.text}</p>
      </article>
    );
  }
  if (e.kind === "rouse" && e.rouse) {
    const { dice, hungerBefore, hungerAfter } = e.rouse;
    const risk = /frenzy/i.test(e.text);
    const up = hungerAfter > hungerBefore;
    return (
      <article className={`${c} rz-${risk ? "risk" : up ? "up" : "hold"}`}>
        <Top e={e} onDismiss={onDismiss} />
        <div className="tiles" role="img" aria-label={`Rouse dice: ${dice.join(", ")}`} style={{ marginTop: 10 }}>
          {dice.map((d, i) => (
            <span key={i} className={`t r${d <= 5 ? " h" : " ok"}`} data-face={rouseFace(d)}>
              <span className="tv">{d}</span>
            </span>
          ))}
        </div>
        <div className="out">
          <span className="n">
            {hungerAfter}
            <small>hunger</small>
          </span>
          <span className="w">{risk ? "Frenzy risk" : up ? "Hunger rises" : "Holds"}</span>
        </div>
        <p className="rc-txt">{e.text}</p>
      </article>
    );
  }
  if (e.kind === "set") {
    const body = (
      <>
        <span className="ck" aria-hidden="true">
          ✓
        </span>
        <span>
          <b>{e.text}</b>
          <small>› {e.input}</small>
        </span>
      </>
    );
    return (
      <article className={`${c} rc-s`}>
        {onDismiss ? (
          <button type="button" className="rc-s-b" aria-expanded={true} onClick={onDismiss}>
            {body}
          </button>
        ) : (
          body
        )}
      </article>
    );
  }
  if (e.kind === "help") {
    return (
      <article className={c}>
        <Top e={e} onDismiss={onDismiss} />
        <ul className="help">
          {e.lines?.map((l) => {
            const [a, b] = l.split(/\s{2,}/);
            return (
              <li key={l}>
                <code>{a}</code>
                <span>{b ?? ""}</span>
              </li>
            );
          })}
        </ul>
      </article>
    );
  }
  return (
    <article className={`${c} rc-e`}>
      <Top e={e} onDismiss={onDismiss} />
      <p className="rc-txt">
        <b>?</b> {e.text}. Type <code>help</code> for the list.
      </p>
    </article>
  );
}

/** One line for earlier entries. */
export function MiniReceipt({ e }: { e: TimedEntry }) {
  let result;
  let marks = null;
  if (e.kind === "roll" && e.roll && e.summary) {
    const { cls, word } = rollResult(e);
    result = (
      <span className={`mr ${cls}`}>
        {e.summary.successes} · {word}
      </span>
    );
    marks = (
      <span className="mt" aria-hidden="true">
        {e.roll.dice.slice(0, 14).map((d, i) => (
          <i key={i} className={[d.hunger && "h", d.value >= 6 && "ok"].filter(Boolean).join(" ")} />
        ))}
      </span>
    );
  } else {
    result = <span className="mr k">{{ rouse: "Rouse", error: "Error", help: "Help", set: "Set", roll: "Roll" }[e.kind]}</span>;
  }
  return (
    <span className="mini">
      <span className="mi">{e.kind === "set" || e.kind === "rouse" ? e.text : e.input}</span>
      {marks}
      {result}
    </span>
  );
}
