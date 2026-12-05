import { describe, expect, it } from 'vitest';
import { niceStep, roundAmount, type Level } from '../src/core/round.ts';

// The agreed behavior of the curve. When tuning FRACTION in round.ts, run
// `npm run curve` and update this table in the same change.
//
// Maintainer decisions (2026-12-05): $47 rounds to $45 on Normal; $2.49
// rounding to $2 is fine; $778 may go to $775 or $800 (either is fine, so
// Gentle's $775 is not a bug).
const TABLE: [amount: number, gentle: number, normal: number, aggressive: number][] = [
  [0.79, 0.79, 0.8, 0.8],
  [1.49, 1.5, 1.5, 1.5],
  [2.49, 2, 2, 2],
  [4.37, 4, 4, 4],
  [9.99, 10, 10, 10],
  [19.99, 20, 20, 20],
  [24.99, 25, 25, 25],
  [47, 47, 45, 50],
  [149.99, 150, 150, 150],
  [778, 775, 800, 800],
  [802, 800, 800, 800],
  [1340, 1350, 1300, 1250],
  [23850, 24000, 25000, 25000],
];

describe('roundAmount', () => {
  it.each(TABLE)('%d -> %d / %d / %d', (amount, gentle, normal, aggressive) => {
    expect(roundAmount(amount, 'gentle').value).toBe(gentle);
    expect(roundAmount(amount, 'normal').value).toBe(normal);
    expect(roundAmount(amount, 'aggressive').value).toBe(aggressive);
  });

  it('makes the two flights from the README the same price', () => {
    expect(roundAmount(778, 'normal').value).toBe(roundAmount(802, 'normal').value);
  });

  it('never rounds a positive amount to zero', () => {
    for (const level of ['gentle', 'normal', 'aggressive'] as Level[]) {
      for (const a of [0.01, 0.04, 0.1, 0.5, 1, 1.99, 2]) {
        expect(roundAmount(a, level).value).toBeGreaterThan(0);
      }
    }
  });

  it('is monotonic: a bigger amount never rounds to a smaller result', () => {
    for (const level of ['gentle', 'normal', 'aggressive'] as Level[]) {
      let prev = 0;
      for (let a = 0.5; a < 100_000; a *= 1.013) {
        const v = roundAmount(a, level).value;
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    }
  });

  it('stays within a sane error bound', () => {
    for (let a = 2; a < 1_000_000; a *= 1.07) {
      const v = roundAmount(a, 'aggressive').value;
      expect(Math.abs(v - a) / a).toBeLessThan(0.25);
    }
  });

  it('passes through junk unchanged', () => {
    expect(roundAmount(0, 'normal').value).toBe(0);
    expect(roundAmount(Number.NaN, 'normal').value).toBeNaN();
  });
});

describe('niceStep', () => {
  it('picks the largest nice number at or below the limit', () => {
    expect(niceStep(77.8)).toBe(50);
    expect(niceStep(100)).toBe(100);
    expect(niceStep(30)).toBe(25);
    expect(niceStep(3)).toBe(1); // 2.5 is not used below 25
    expect(niceStep(0)).toBe(0.01);
  });
});
