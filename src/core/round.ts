/**
 * The rounding curve. Pure math, no DOM, no browser APIs.
 *
 * Idea: the bigger the amount, the bigger the rounding step. For an amount
 * `v` and a level, the step is the largest "nice" number that is at most
 * `v * FRACTION[level]`. Nice numbers are the ones people use when they talk
 * about money: 1, 5, 10, 25, 50, 100, 250, 500, 1000, ...
 *
 * The amount is then rounded to the nearest multiple of that step. Because
 * the step is relative to the amount, the curve is currency-agnostic: it
 * treats ¥12,345 and $12,345 the same way, which is what we want — a 1–2%
 * difference is noise in any currency.
 *
 * To tune the curve, change FRACTION and run `npm run curve` to see a table.
 * The expectations in test/round.test.ts document the agreed behavior; update
 * them in the same change.
 */

export type Level = 'gentle' | 'normal' | 'aggressive';

export const LEVELS: readonly Level[] = ['gentle', 'normal', 'aggressive'];

/** Roughly: the biggest step allowed, as a fraction of the amount. */
export const FRACTION: Readonly<Record<Level, number>> = {
  gentle: 0.06,
  normal: 0.12,
  aggressive: 0.25,
};

/**
 * Nice step multipliers per power of ten. 2.5 is only used from 25 upward,
 * because a step of 2.5 produces amounts like 27.50, which are not round.
 */
const MULTIPLIERS = [1, 2.5, 5] as const;

/** From this amount up, results are always whole units (no cents). */
export const WHOLE_UNITS_FROM = 2;

/** The smallest step we ever use (one cent / one hundredth of a unit). */
const MIN_STEP = 0.01;

/** Largest nice step <= limit. */
export function niceStep(limit: number): number {
  if (!(limit > MIN_STEP)) return MIN_STEP;
  let best = MIN_STEP;
  for (let exp = -2; exp <= 15; exp++) {
    const scale = 10 ** exp;
    if (scale > limit) break;
    for (const m of MULTIPLIERS) {
      if (m === 2.5 && exp < 1) continue;
      const step = m * scale;
      if (step <= limit && step > best) best = step;
    }
  }
  return best;
}

export interface Rounded {
  /** The rounded amount. */
  value: number;
  /** Gap to the neighbouring round values; `step >= 1` means a whole number. */
  step: number;
}

/** Amounts above this (in units, not cents) are passed through untouched. */
const MAX_AMOUNT = 1e13;

/**
 * The ladder of round values for one level, in integer cents, ascending.
 *
 * Each rung is the next multiple of the step that applies at the previous
 * rung. Rounding means picking the nearest rung. Because the ladder is a
 * fixed sorted list, rounding is monotonic: a bigger price can never show as
 * a smaller one. (Rounding to the nearest multiple of a step chosen per
 * amount is NOT monotonic: where the step jumps from 50 to 100, $830 would
 * show as $850 but $840 as $800.)
 */
function buildLadder(level: Level): number[] {
  const rungs: number[] = [];
  let cents = 1;
  while (cents <= MAX_AMOUNT * 100) {
    rungs.push(cents);
    const units = cents / 100;
    let step = niceStep(units * FRACTION[level]);
    if (units >= WHOLE_UNITS_FROM && step < 1) step = 1;
    const stepCents = Math.round(step * 100);
    cents = (Math.floor(cents / stepCents) + 1) * stepCents;
  }
  return rungs;
}

const ladders = new Map<Level, number[]>();
function ladder(level: Level): number[] {
  let l = ladders.get(level);
  if (!l) {
    l = buildLadder(level);
    ladders.set(level, l);
  }
  return l;
}

/**
 * Round an amount according to the curve.
 *
 * Amounts of WHOLE_UNITS_FROM or more always round to whole units: nobody
 * comparison-shops on cents. Smaller amounts keep cents. A positive amount
 * never rounds to zero.
 */
export function roundAmount(amount: number, level: Level): Rounded {
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return { value: amount, step: MIN_STEP };
  const rungs = ladder(level);
  const cents = amount * 100;
  // Binary search for the first rung >= cents.
  let lo = 0;
  let hi = rungs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rungs[mid]! < cents) lo = mid + 1;
    else hi = mid;
  }
  const upper = rungs[lo]!;
  const lower = lo > 0 ? rungs[lo - 1]! : upper;
  // Ties go up, like ordinary rounding.
  const pick = cents - lower < upper - cents ? lower : upper;
  const idx = pick === upper ? lo : lo - 1;
  const neighbour = rungs[idx + 1] ?? pick;
  return { value: pick / 100, step: Math.max(neighbour - pick, pick - (rungs[idx - 1] ?? 0)) / 100 };
}
