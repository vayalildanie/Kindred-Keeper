/**
 * How many generated cases to try. On a push the seed is fixed, so a push never fails by luck; `npm run test:deep`
 * (KK_DEEP=1) tries 10 times as many from a new seed. A failure prints its seed and path: pass both to replay it.
 *
 * `fc.assert` returns a promise: always `await` it, or a failure isn't tied to its test.
 */
const DEEP = process.env.KK_DEEP === "1";

export const settings = (runs: number): { numRuns: number; seed?: number } => (DEEP ? { numRuns: runs * 10 } : { numRuns: runs, seed: 20261228 });

/** A time limit in ms, 10 times longer for the deep run. */
export const slow = (ms: number): number => (DEEP ? ms * 10 : ms);
