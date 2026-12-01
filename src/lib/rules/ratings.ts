export type Box = "" | "superficial" | "aggravated";

const BOX_ORDER: Box[] = ["", "superficial", "aggravated"];

export function cycleBox(b: Box): Box {
  return BOX_ORDER[(BOX_ORDER.indexOf(b) + 1) % BOX_ORDER.length];
}
