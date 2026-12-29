/** V5 damage, written apart from the app: one point at a time. Never import from src/lib/rules here. */
export function damaged(max: number, superficial: number, aggravated: number, type: "superficial" | "aggravated", amount: number) {
  let s = superficial;
  let a = aggravated;
  for (let point = 0; point < amount; point++) {
    const empty = max - s - a > 0;
    if (type === "superficial" && empty) s++;
    else if (type === "aggravated" && empty) a++;
    else if (s > 0) {
      s--;
      a++;
    }
  }
  return { superficial: s, aggravated: a };
}
