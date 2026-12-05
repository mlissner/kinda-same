import { describe, expect, it } from 'vitest';
import { findMoney, formatLike, parseNumber } from '../src/core/money.ts';
import { roundAmount } from '../src/core/round.ts';

/** Round every non-range amount in `text` at Normal and return the new text. */
function roundText(text: string): string {
  let out = text;
  for (const m of findMoney(text).reverse()) {
    if (m.inRange) continue;
    const r = roundAmount(m.amount, 'normal');
    out = out.slice(0, m.numStart) + formatLike(r.value, r.step, m.style) + out.slice(m.numEnd);
  }
  return out;
}

describe('findMoney + formatLike', () => {
  it.each([
    // US / Canada
    ['Flight $778.00', 'Flight $800'],
    ['$802', '$800'],
    ['C$1,999.99', 'C$2,000'],
    ['CA$ 47.50', 'CA$ 50'],
    ['US$5', 'US$5'],
    ['12,99 $', '13 $'],
    ['Save $20!', 'Save $20!'],
    ['Was $918.99, now $849.99', 'Was $900, now $850'],
    ['$999', '$1,000'],
    ['1999 USD', '2000 USD'],
    // Europe
    ['1.234,56 €', '1.200 €'],
    ['€1,234.56', '€1,200'],
    ['EUR 49,90', 'EUR 50'],
    ['12 345,00 kr', '12 000 kr'],
    ["CHF 1'340.50", "CHF 1'300"],
    ['£23,850', '£25,000'],
    ['999,00 zł', '1.000 zł'],
    // Asia
    ['¥12,345', '¥12,000'],
    ['12,345円', '12,000円'],
    ['₹1,23,456', '₹1,20,000'],
    // Small amounts keep cents
    ['$0.79', '$0.80'],
    // The next element's text can follow with no space
    ['$82.99List: $82.99', '$85List: $85'],
    ['$47each', '$45each'],
    ['Save $20Now', 'Save $20Now'],
  ])('%s -> %s', (input, expected) => {
    expect(roundText(input)).toBe(expected);
  });

  it.each([
    ['$10–$20'],
    ['$10 - $20'],
    ['$10 to $20'],
    ['$10–20'],
    ['10 € – 20 €'],
  ])('leaves the range %s alone', (input) => {
    expect(roundText(input)).toBe(input);
  });

  it.each([
    ['$1.2M raise'],
    ['$5k'],
    ['$5K bonus'],
    ['$3.4bn deal'],
    ['$1.2 million'],
    ['$4.37 billion budget'],
    ['$3.459/gal'], // ambiguous: not $3,459
    ['R2-D2'],
    ['Call 555-1234'],
    ['Model X200'],
    ['20% off'],
    ['Version 1.234'],
  ])('does not touch %s', (input) => {
    expect(roundText(input)).toBe(input);
  });
});

describe('parseNumber', () => {
  it('reads decimals and grouping', () => {
    expect(parseNumber('1,234.56')).toEqual({
      amount: 1234.56,
      style: { decimal: '.', group: ',', lakh: false, decimals: 2, intDigits: 4 },
    });
    expect(parseNumber('1.234,5')?.amount).toBe(1234.5);
  });
  it('rejects nonsense', () => {
    expect(parseNumber('1,234,56')).toBeNull();
  });
});
