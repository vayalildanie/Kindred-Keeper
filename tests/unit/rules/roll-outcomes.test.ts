// @vitest-environment node
import { describe, expect, it } from "vitest";
import { summarizeRoll } from "@/lib/rules/dice";
import { outcomeOf, type PlainDie } from "../../support/v5-dice";

const app = (dice: PlainDie[], difficulty: number) => {
  const { successes, label } = summarizeRoll({ dice, difficulty, rerolled: false });
  return { successes, label };
};
const FACES = [1, 5, 6, 10];

describe("every outcome, against separately written rules", () => {
  it("1 to 4 dice on their edge faces, every number of Hunger dice, difficulty 0 to 5", () => {
    let cases = 0;
    const wrong: string[] = [];
    for (let size = 1; size <= 4; size++) {
      for (let n = 0; n < FACES.length ** size; n++) {
        const values = Array.from({ length: size }, (_, i) => FACES[Math.floor(n / FACES.length ** i) % FACES.length]);
        for (let hunger = 0; hunger <= size; hunger++) {
          const dice = values.map((value, i) => ({ value, hunger: i >= size - hunger }));
          for (let difficulty = 0; difficulty <= 5; difficulty++) {
            cases++;
            const [got, want] = [app(dice, difficulty), outcomeOf(dice, difficulty)];
            if (got.successes !== want.successes || got.label !== want.label) wrong.push(`${values} H${hunger} diff ${difficulty}: ${JSON.stringify(got)} not ${JSON.stringify(want)}`);
          }
        }
      }
    }
    expect(cases).toBe(6 * (4 * 2 + 16 * 3 + 64 * 4 + 256 * 5));
    expect(wrong).toEqual([]);
  });

  it("one die on every face, normal and Hunger", () => {
    for (let value = 1; value <= 10; value++) {
      for (const hunger of [false, true]) expect(app([{ value, hunger }], 1), `${value} ${hunger}`).toEqual(outcomeOf([{ value, hunger }], 1));
    }
  });
});
