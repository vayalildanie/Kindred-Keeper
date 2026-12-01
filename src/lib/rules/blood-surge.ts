import { RULES } from "@/lib/sheet/names";

const level = (bloodPotency: number) => Math.min(10, Math.max(0, Math.floor(Number.isFinite(bloodPotency) ? bloodPotency : 0)));

/** Superficial Health one mend heals, by Blood Potency (the rules table's `mend` column). */
export function mendAmount(bloodPotency: number): number {
  return RULES.bloodPotency[level(bloodPotency)].mend;
}

/** Dice a Blood Surge adds to the next roll, by Blood Potency (the rules table's `surge` column). */
export function surgeDice(bloodPotency: number): number {
  return RULES.bloodPotency[level(bloodPotency)].surge;
}
