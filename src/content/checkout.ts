/**
 * Guessing whether a URL is a cart or checkout page, for the "round at
 * checkout" setting. A guess is fine here: the worst case is that rounding
 * stays on (or off) on one page.
 */

// Words that, as a whole path segment or subdomain label, signal a cart or
// checkout. Matched against hostname labels and path segments split on
// / . - _ so "checkout.example.com", "/cart", "/my-basket" all match, but
// "/cartoons" does not.
const WORDS = new Set([
  'cart',
  'carts',
  'basket',
  'bag',
  'checkout',
  'payment',
  'payments',
  'pay',
  'billing',
  'purchase',
  'order-review',
  'warenkorb',
  'kasse',
  'panier',
  'carrito',
  'carrello',
  'winkelwagen',
  'kassa',
]);

export function isCheckoutUrl(url: URL): boolean {
  const parts = `${url.hostname} ${url.pathname}`.toLowerCase().split(/[\s/._-]+/);
  if (parts.some((p) => WORDS.has(p))) return true;
  return /(^|\/)order-review(\/|$)/i.test(url.pathname);
}
