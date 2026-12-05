import { describe, expect, it } from 'vitest';
import { isCheckoutUrl } from '../src/content/checkout.ts';
import { activeLevel, DEFAULTS, isSiteDisabled, sanitize } from '../src/settings.ts';

describe('sanitize', () => {
  it('fills defaults for garbage', () => {
    expect(sanitize(undefined)).toEqual(DEFAULTS);
    expect(sanitize({ enabled: 'yes', level: 'extreme', disabledSites: 'x' })).toEqual(DEFAULTS);
  });
  it('cleans the site list', () => {
    const s = sanitize({ disabledSites: ['www.Amazon.com', 'amazon.com', 42, '<script>', 'ebay.ca'] });
    expect(s.disabledSites).toEqual(['amazon.com', 'ebay.ca']);
  });
});

describe('isSiteDisabled', () => {
  it('matches the site and its subdomains only', () => {
    expect(isSiteDisabled('www.amazon.com', ['amazon.com'])).toBe(true);
    expect(isSiteDisabled('smile.amazon.com', ['amazon.com'])).toBe(true);
    expect(isSiteDisabled('notamazon.com', ['amazon.com'])).toBe(false);
  });
});

describe('isCheckoutUrl', () => {
  it.each([
    ['https://www.amazon.com/gp/cart/view.html', true],
    ['https://checkout.shopify.com/123', true],
    ['https://shop.example/en/basket', true],
    ['https://example.de/warenkorb', true],
    ['https://www.example.com/cartoons', false],
    ['https://www.example.com/products/bag-of-chips', true], // acceptable false positive
    ['https://www.example.com/flights', false],
  ])('%s -> %s', (url, expected) => {
    expect(isCheckoutUrl(new URL(url))).toBe(expected);
  });
});

describe('activeLevel', () => {
  const url = new URL('https://www.amazon.com/cart');
  it('respects each setting', () => {
    expect(activeLevel(DEFAULTS, url)).toBe('normal');
    expect(activeLevel({ ...DEFAULTS, enabled: false }, url)).toBeNull();
    expect(activeLevel({ ...DEFAULTS, roundAtCheckout: false }, url)).toBeNull();
    expect(activeLevel({ ...DEFAULTS, disabledSites: ['amazon.com'] }, url)).toBeNull();
  });
});
