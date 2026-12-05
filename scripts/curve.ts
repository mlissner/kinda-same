/**
 * Print a table of how the curve rounds sample amounts at each level.
 * Usage: npm run curve [-- 778 802 4.37 ...]
 */
import { LEVELS, roundAmount } from '../src/core/round.ts';

const defaults = [
  0.79, 1.49, 4.37, 9.99, 13.99, 19.99, 24.99, 47, 89.95, 149.99, 199, 349, 778, 802, 1340, 2499,
  23850, 349_000, 1_250_000,
];
const args = process.argv.slice(2).map(Number).filter(Number.isFinite);
const amounts = args.length ? args : defaults;

const pad = (s: string, n: number) => s.padStart(n);
console.log(pad('amount', 12) + LEVELS.map((l) => pad(l, 18)).join(''));
for (const a of amounts) {
  const cells = LEVELS.map((l) => {
    const r = roundAmount(a, l);
    const pct = (((r.value - a) / a) * 100).toFixed(1);
    return pad(`${r.value} (${pct}%)`, 18);
  });
  console.log(pad(String(a), 12) + cells.join(''));
}
