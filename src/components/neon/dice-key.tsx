import type { DieFace } from "@/lib/dice-art";

interface KeyItem {
  cls: string;
  face: DieFace;
  value: number;
  numLabel: string;
  symLabel: string;
}

const NORMAL: readonly KeyItem[] = [
  { cls: "t", face: "blank", value: 3, numLabel: "1–5 fail", symLabel: "blank · fail" },
  { cls: "t ok", face: "success", value: 7, numLabel: "6–9 success", symLabel: "success" },
  { cls: "t ok ten", face: "crit", value: 10, numLabel: "10 crit", symLabel: "crit" },
];

const HUNGER: readonly KeyItem[] = [
  { cls: "t h one", face: "bestial", value: 1, numLabel: "1 bestial", symLabel: "bestial fail" },
  { cls: "t h", face: "blank", value: 3, numLabel: "2–5 fail", symLabel: "blank · fail" },
  { cls: "t h ok", face: "success", value: 7, numLabel: "6–9 success", symLabel: "success" },
  { cls: "t h ok ten", face: "messy", value: 10, numLabel: "10 messy", symLabel: "messy crit" },
];

function Group({ title, items, symbols }: { title: string; items: readonly KeyItem[]; symbols: boolean }) {
  return (
    <div className="dkey-g">
      <div className="dkey-h">{title}</div>
      <div className="dkey-row">
        {items.map((item) => (
          <span key={item.numLabel} className="dkey-i">
            <span className={item.cls} data-face={item.face} aria-hidden="true">
              <span className="tv">{item.value}</span>
            </span>
            <span>{symbols ? item.symLabel : item.numLabel}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Compact dice outcome key shown inside the empty receipt box, adapting to the Dice Symbols setting. */
export function DiceKey({ symbols }: { symbols: boolean }) {
  return (
    <div className="dkey">
      <Group title="Normal dice" items={NORMAL} symbols={symbols} />
      <Group title="Hunger dice" items={HUNGER} symbols={symbols} />
    </div>
  );
}
