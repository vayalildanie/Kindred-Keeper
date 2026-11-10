export type Box = "" | "superficial" | "aggravated";

/** Clicking the current top dot clears it; anything else fills up to the clicked dot. */
export function clickRating(current: number, index: number): number {
  return index + 1 === current ? index : index + 1;
}

const BOX_ORDER: Box[] = ["", "superficial", "aggravated"];

export function cycleBox(b: Box): Box {
  return BOX_ORDER[(BOX_ORDER.indexOf(b) + 1) % BOX_ORDER.length];
}
