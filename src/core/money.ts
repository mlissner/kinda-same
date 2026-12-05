/**
 * Finding money amounts in plain text and re-formatting rounded amounts in
 * the same style. Pure string logic, no DOM, no browser APIs.
 *
 * We never need to know *which* currency an amount is in ("$" might be USD,
 * CAD or AUD): the rounding curve is relative to the amount. We only need to
 * know where the number is and how it is written (decimal separator, digit
 * grouping) so the rounded amount looks native on the page.
 */

/**
 * Currency markers that appear before the number and start with a letter:
 * "US$12", "CHF 12", "Rs. 12". These must not follow another letter, or we'd
 * match inside words. Multi-character dollar variants come first, so "CA$"
 * wins over a bare "$".
 */
const WORD_PREFIXES = [
  'US\\$',
  'CA\\$',
  'C\\$',
  'AU\\$',
  'A\\$',
  'NZ\\$',
  'HK\\$',
  'S\\$',
  'MX\\$',
  'R\\$',
  'Rs\\.?',
  'CHF',
  'Fr\\.',
  'zł',
  'kr\\.?',
];

/**
 * Currency symbols that appear before the number: "$12", "€12". These MAY
 * directly follow a letter or digit, because sites often put a price in an
 * element styled as a block right after the product name or another price,
 * so the joined text reads "Travel pillow$24.95" or "$189.99$219.99".
 */
const SYMBOL_PREFIXES = ['\\$', '€', '£', '¥', '￥', '₹', '₩', '₺', '₪', '₱', '฿', '₫'];

/** Currency markers that appear after the number: "12 €", "12 kr", "12円". */
const SUFFIXES = ['€', '£', '\\$', 'kr\\.?', ',-', 'zł', 'Kč', 'Ft', 'lei', '円', '元', '₫', '₽', 'CHF', 'Fr\\.'];

/** ISO 4217 codes we recognise before or after a number: "USD 12", "12 EUR". */
const ISO_CODES = [
  'USD',
  'CAD',
  'AUD',
  'NZD',
  'EUR',
  'GBP',
  'JPY',
  'CNY',
  'RMB',
  'CHF',
  'INR',
  'MXN',
  'BRL',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'CZK',
  'HUF',
  'HKD',
  'SGD',
  'ZAR',
  'KRW',
  'TRY',
  'ILS',
];

// Grouping separators: comma, dot, space, no-break space, narrow no-break
// space, thin space, apostrophe, right single quote.
const GROUP = "[,.\\u0020\\u00a0\\u202f\\u2009'’]";

// Integer part, given the index of its own grouping capture group so the
// backreference keeps the separator consistent. Order matters: grouped forms
// first.
//  - Western grouping, one consistent separator: 1,234,567 / 1.234.567 / 1 234 567
//  - Indian (lakh) grouping: 1,23,45,678
//  - Ungrouped digits: 1234567
const int = (groupIndex: number) =>
  `(?:\\d{1,3}(?:(${GROUP})\\d{3})(?:\\${groupIndex}\\d{3})*|\\d{1,2}(?:,\\d{2})+,\\d{3}|\\d+)`;

// Optional decimal part: separator plus 1–2 digits. A separator followed by
// exactly 3 digits was already consumed as grouping above.
const DEC = '(?:[.,]\\d{1,2})?';

const SP = '[\\u0020\\u00a0\\u202f\\u2009]?';
const wordPrefixAlt = [...ISO_CODES, ...WORD_PREFIXES].join('|');
const symbolPrefixAlt = SYMBOL_PREFIXES.join('|');
// One capture group for the marker. Word markers can't follow a letter or
// digit; symbols can follow anything (adjacent prices: "$189.99$219.99").
const PREFIX = `((?<![\\p{L}\\d])(?:${wordPrefixAlt})|(?:${symbolPrefixAlt}))`;
const suffixAlt = [...ISO_CODES, ...SUFFIXES].join('|');

// Two alternatives: marker before the number, or after it.
// Capture groups: 1 = prefix, 2 = number, (3 = grouping sep),
//                 4 = number, (5 = grouping sep), 6 = suffix.
// Lookarounds keep us from matching inside longer numbers, and skip
// abbreviated amounts like "$1.2M", "$5k" or "$3 billion": those aren't prices
// to round. Any other letters after the number are just the next word
// ("$82.99List: ..." when a site puts two elements side by side), so they
// don't block a match.
/** Magnitude abbreviations and words. A number followed by one is skipped. */
const MAGNITUDE =
  '(?:[kKmMbBtT]|bn|Bn|mn|Mn|mm|MM|tn|mil|mio|Mio|mrd|Mrd|cr|Cr|lakh|crore)(?!\\p{L})' +
  '|[\\u0020\\u00a0]?(?:[Tt]housand|[Mm]illion|[Bb]illion|[Tt]rillion|[Ll]akh|[Cc]rore)(?!\\p{L})';
const NOT_MAGNITUDE = `(?![.,]?\\d)(?!${MAGNITUDE})`;

const MONEY_RE = new RegExp(
  `${PREFIX}${SP}(${int(3)}${DEC})${NOT_MAGNITUDE}` +
    `|(?<![\\p{L}\\d.,])(${int(5)}${DEC})${SP}(${suffixAlt})(?![\\p{L}\\d])`,
  'gu',
);

const MARKER_RE = new RegExp(`${wordPrefixAlt}|${symbolPrefixAlt}|${suffixAlt}`, 'u');

/** Cheap pre-check: is there any digit and any currency-ish marker at all? */
export function mightContainMoney(text: string): boolean {
  return /\d/.test(text) && MARKER_RE.test(text);
}

/**
 * Markers whose currencies use "." as the decimal separator. After one of
 * these, "$3.459" is ambiguous (gas is priced to tenths of a cent), so an
 * amount grouped with "." is skipped rather than read as 3,459.
 */
const DOT_DECIMAL_MARKER = /\$|£|¥|￥|₹|₩|₱|฿|Rs|USD|CAD|AUD|NZD|GBP|JPY|CNY|RMB|INR|MXN|HKD|SGD|KRW|ILS/u;

export interface NumberStyle {
  /** Decimal separator used, or null if the amount had no decimals. */
  decimal: '.' | ',' | null;
  /** Grouping separator used, or null if the amount was not grouped. */
  group: string | null;
  /** Indian lakh grouping (1,23,456) rather than groups of three. */
  lakh: boolean;
  /** Number of decimal digits in the original. */
  decimals: number;
  /** Number of integer digits in the original. */
  intDigits: number;
}

export interface MoneyMatch {
  /** Offset of the whole match (marker + number) in the text. */
  start: number;
  end: number;
  /** Offset of just the number. This is the only part we replace. */
  numStart: number;
  numEnd: number;
  /** The parsed amount. */
  amount: number;
  style: NumberStyle;
  /** True if this amount is one end of a range like "$10–$20"; we skip those. */
  inRange: boolean;
}

/** Parse the number part of a match into an amount and its style. */
export function parseNumber(raw: string): { amount: number; style: NumberStyle } | null {
  let decimal: '.' | ',' | null = null;
  let decimals = 0;
  let intPart = raw;
  const decMatch = /([.,])(\d{1,2})$/.exec(raw);
  if (decMatch) {
    decimal = decMatch[1] as '.' | ',';
    decimals = decMatch[2]!.length;
    intPart = raw.slice(0, -decMatch[0].length);
  }
  const groupMatch = /\D/.exec(intPart);
  const group = groupMatch ? groupMatch[0] : null;
  if (group !== null && group === decimal) return null; // "1,234,56": nonsense
  const lakh = /^\d{1,2}(?:,\d{2})+,\d{3}$/.test(intPart);
  const digits = intPart.replace(/\D/g, '');
  if (!digits) return null;
  const amount = Number(digits) + (decMatch ? Number(`0.${decMatch[2]}`) : 0);
  if (!Number.isFinite(amount)) return null;
  return { amount, style: { decimal, group, lakh, decimals, intDigits: digits.length } };
}

// Words and dashes that join the two ends of a price range.
const RANGE_JOINER = /^[\s ]*(?:-|–|—|~|to|bis|à|a|al|tot|till|до)[\s ]*$/iu;
const RANGE_TAIL = /^[\s ]*(?:-|–|—|~|to|bis|à|a|al|tot|till|до)[\s ]*\d/iu;

/** Find all money amounts in a string. */
export function findMoney(text: string): MoneyMatch[] {
  if (!mightContainMoney(text)) return [];
  const out: MoneyMatch[] = [];
  for (const m of text.matchAll(MONEY_RE)) {
    const whole = m[0];
    const start = m.index;
    const isPrefix = m[2] !== undefined;
    const raw = isPrefix ? m[2] : m[4];
    const marker = isPrefix ? m[1] : m[6];
    if (raw === undefined || marker === undefined) continue;
    // Locate the number inside the whole match.
    const rel = isPrefix ? whole.lastIndexOf(raw) : whole.indexOf(raw);
    const parsed = parseNumber(raw);
    if (!parsed || parsed.amount <= 0) continue;
    if (parsed.style.group === '.' && DOT_DECIMAL_MARKER.test(marker)) continue;
    out.push({
      start,
      end: start + whole.length,
      numStart: start + rel,
      numEnd: start + rel + raw.length,
      amount: parsed.amount,
      style: parsed.style,
      inRange: false,
    });
  }
  // Mark ranges: two amounts joined by a dash or "to", or one amount followed
  // by a joiner and a bare number ("$10–20").
  for (let i = 0; i < out.length; i++) {
    const cur = out[i]!;
    const next = out[i + 1];
    if (next && RANGE_JOINER.test(text.slice(cur.end, next.start))) {
      cur.inRange = true;
      next.inRange = true;
    }
    if (RANGE_TAIL.test(text.slice(cur.end, cur.end + 12))) cur.inRange = true;
  }
  return out;
}

/** Format a rounded amount in the same style as the original number. */
export function formatLike(value: number, step: number, style: NumberStyle): string {
  const showDecimals = step < 1;
  const decimals = showDecimals ? Math.max(style.decimals, 2) : 0;
  const fixed = value.toFixed(decimals);
  const [intDigits, fracDigits] = fixed.split('.') as [string, string | undefined];

  const decimalSep = style.decimal ?? (style.group === '.' ? ',' : '.');
  let group: string | null = style.group;
  if (group === null && intDigits.length >= 4) {
    // The original had no grouping. If it was long enough to have needed
    // grouping, the site doesn't group: keep it that way. If it was short
    // (e.g. "$999" -> "$1,000"), pick the grouping that fits the decimal.
    const originalWasShort = style.intDigits < 4;
    group = originalWasShort ? (decimalSep === ',' ? '.' : ',') : null;
  }

  let intOut = intDigits;
  if (group !== null && intDigits.length >= 4) {
    intOut = style.lakh ? groupLakh(intDigits, group) : groupThousands(intDigits, group);
  }
  return fracDigits !== undefined ? `${intOut}${decimalSep}${fracDigits}` : intOut;
}

function groupThousands(digits: string, sep: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

function groupLakh(digits: string, sep: string): string {
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  return rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, sep)}${sep}${last3}` : last3;
}
