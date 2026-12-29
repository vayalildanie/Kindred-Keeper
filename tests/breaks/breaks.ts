/**
 * Rules broken on purpose, one at a time, by `npm run test:breaks`: each must make a test fail. A new rule adds its own
 * break here. `from` occurs exactly once in `file` (line endings read as LF).
 */
export interface Break {
  file: string;
  from: string;
  to: string;
  /** The test files meant to notice. */
  tests: readonly string[];
  /** Why a player could never see it; only these may go unnoticed. */
  invisible?: string;
}
const OUTCOMES = "tests/unit/rules/roll-outcomes.test.ts";
const PERMUTATIONS = "tests/unit/rules/roll-permutations.test.ts";
const LIMITS = "tests/unit/rules/command-limits.test.ts";
const COMMANDS = "tests/unit/rules/command.test.ts";
const SEQUENCES = "tests/unit/neon/command-sequences.test.tsx";
const PRICES = "tests/unit/rules/xp-prices.test.ts";
const SESSIONS = "tests/unit/character/spending-sessions.test.ts";
const ROUND_TRIP = "tests/unit/storage/round-trip.test.ts";
const IMPORT = "tests/unit/storage/import-file.test.ts";
const EVERY_EDIT = "tests/unit/sheet/every-edit.test.ts";
const TRACK = "tests/unit/sheet/track-undo.test.ts";

export const BREAKS: readonly Break[] = [
  { file: "src/lib/rules/dice.ts", from: "d.value >= 6", to: "d.value >= 7", tests: [OUTCOMES] },
  { file: "src/lib/rules/dice.ts", from: "Math.floor(tens / 2) * 2", to: "Math.floor(tens / 2)", tests: [OUTCOMES] },
  { file: "src/lib/rules/dice.ts", from: "const crit = tens >= 2", to: "const crit = tens > 2", tests: [OUTCOMES] },
  { file: "src/lib/rules/dice.ts", from: "hungerOne && successes === 0", to: "hungerOne", tests: [OUTCOMES] },
  { file: "src/lib/rules/dice.ts", from: ".slice(0, 3)", to: ".slice(0, 4)", tests: [LIMITS] },
  { file: "src/lib/rules/dice.ts", from: "successes >= difficulty", to: "successes > difficulty", tests: [OUTCOMES] },
  { file: "src/lib/rules/command.ts", from: "Math.max(1, rawPool)", to: "Math.max(0, rawPool)", tests: [PERMUTATIONS] },
  { file: "src/lib/rules/command.ts", from: "rawPool > MAX_POOL", to: "rawPool >= MAX_POOL", tests: [COMMANDS] },
  { file: "src/lib/rules/command.ts", from: "n < 1 || n > 3", to: "n < 1 || n > 4", tests: [COMMANDS] },
  { file: "src/lib/rules/command.ts", from: "t.kind === \"flaw\" ? -t.dots", to: "t.kind === \"flaw\" ? t.dots", tests: [PERMUTATIONS] },
  { file: "src/lib/rules/command.ts", from: "splitPool(total, sheet.tracking.hunger,", to: "splitPool(total, 0,", tests: [PERMUTATIONS] },
  { file: "src/lib/rules/run-command.ts", from: "die > 5", to: "die > 6", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "hunger < 5 ?", to: "hunger < 6 ?", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "newRoll(cmd.pool + surge, bs.hunger", to: "newRoll(cmd.pool + surge, t.hunger", tests: [PERMUTATIONS] },
  { file: "src/lib/rules/run-command.ts", from: "Math.max(0, rating - 1)", to: "rating - 1", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "Math.max(1, empty)", to: "empty", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "Math.min(5, Math.max(0, cmd.set", to: "Math.min(9, Math.max(0, cmd.set", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "Math.max(0, t.hunger - cmd.amount)", to: "t.hunger - cmd.amount", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "Math.min(10 - t.humanity.rating, Math", to: "Math.min(10, Math", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "t.humanity.stains > 10 - r)", to: "t.humanity.stains > 11 - r)", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "i < cmd.count && superficial > 0", to: "i < cmd.count", tests: [LIMITS] },
  { file: "src/lib/rules/run-command.ts", from: "t.max, aggravated + convert", to: "99, aggravated + convert", tests: [LIMITS], invisible: "Only superficial boxes turn aggravated, so the two together never pass the maximum anyway." },
  { file: "src/lib/rules/run-command.ts", from: "Math.min(superficial, t.max - aggravated)", to: "superficial", tests: [LIMITS] },
  { file: "src/components/neon/use-roll-log.ts", from: "    setRedo(a.storageKey, null);\n    return { entry: toEntry(receipt)", to: "    return { entry: toEntry(receipt)", tests: [SEQUENCES], invisible: "redo also checks the newest receipt, which a new command always changes." },
  { file: "src/components/neon/use-roll-log.ts", from: "const again = parseCommand(top.input, start)", to: "const again = parseCommand(top.input, a.sheet)", tests: [SEQUENCES], invisible: "undo refuses when a value the roll used has changed since, so both sheets parse alike." },
  { file: "src/components/neon/use-roll-log.ts", from: "{ ...a, text: u.text, sheet: start }", to: "{ ...a, text: u.text }", tests: [SEQUENCES] },
  { file: "src/lib/rules/xp.ts", from: "\"caitiff\") return 6", to: "\"caitiff\") return 7", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: "level <= to; level++", to: "level < to; level++", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: "(dots - from) * 3", to: "dots * 3", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: "after.bloodPotency, 10)", to: "after.bloodPotency, 5)", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: "(b.level ?? -1) - (a.level ?? -1)", to: "(a.level ?? -1) - (b.level ?? -1)", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: " && (after.skills[skill] ?? 0) > 0", to: "", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: "had.size === 0 && ", to: "", tests: [PRICES] },
  { file: "src/lib/rules/xp.ts", from: "\"thin_blood_alchemy\" ? 5 : 7", to: "\"thin_blood_alchemy\" ? 7 : 7", tests: [PRICES] },
  { file: "src/lib/character/use-active-sheet.ts", from: "spending.startSpent + totalCost", to: "totalCost", tests: [SESSIONS] },
  { file: "src/lib/character/use-active-sheet.ts", from: "startSpent: start.tracking.experience.spent }", to: "startSpent: p.sheet.tracking.experience.spent }", tests: [SESSIONS] },
  { file: "src/lib/storage/import-file.ts", from: "opts.includeReceipts ? closed", to: "opts.includeReceipts ? stored", tests: [ROUND_TRIP, IMPORT] },
  { file: "src/lib/storage/import-file.ts", from: "withoutReceipts(closed)", to: "closed", tests: [ROUND_TRIP, IMPORT] },
  { file: "src/lib/sheet/edit.ts", from: "(s.bom ? BOM : \"\") + s.text", to: "s.text", tests: [EVERY_EDIT] },
  { file: "src/lib/sheet/list-edits.ts", from: "v.trim().replace(/\\s+/g, \" \")", to: "v.trim()", tests: [ROUND_TRIP] },
  // 2.0: damage numbers are set together, so undo can't clamp one against the other halfway.
  {
    file: "src/lib/sheet/changes.ts",
    from: 'superficial: target("superficial"),',
    to: 'superficial: Math.min(target("superficial"), sheet.tracking[track].max - sheet.tracking[track].aggravated),',
    tests: [TRACK],
  },
  { file: "src/lib/predators/offers.ts", from: "if (!limit) return true;", to: "return true;", tests: ["tests/unit/predators/offers.test.ts"] },
  { file: "src/lib/predators/offers.ts", from: "specialties[canonicalKey(name)] ?? []", to: "Object.values(specialties).flat()", tests: ["tests/unit/predators/offers.test.ts"] },
  { file: "src/lib/sheet/edit.ts", from: 'writePath(s, ["tracking", track, "max"], String(max));', to: 'writePath(s, ["tracking", track, "max"], String(max)); writePath(s, ["tracking", "hunger"], "0");', tests: [EVERY_EDIT] },
];
