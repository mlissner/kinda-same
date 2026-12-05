# Store listing text

Copy and paste into the store dashboards.

## Name

Kinda Same

## Summary (short description, ≤132 characters)

Rounds prices so small differences disappear while you comparison shop. $778 vs $802? Both about $800.

## Description

Comparison shopping makes you squint at small differences. Kinda Same rounds
prices on the pages you visit, so you can ignore what doesn't matter and focus
on what does.

Two flights at $778 and $802? Both show as $800. A $4.37 widget shows as $4.
Small prices get small rounding; big prices get bigger rounding.

• Three levels: Gentle, Normal, Aggressive
• Works with dollars, euros, pounds, yen, rupees, francs, kronor, złoty and
  more, in local formats
• Turn it off on any site with one click
• Optionally see exact prices at checkout
• Turning it off restores the original prices immediately

Privacy: Kinda Same collects nothing and makes no network requests. It's open
source: https://github.com/mlissner/kinda-same

## Category

- Chrome: Shopping
- Firefox: Shopping
- Edge: Shopping

## Chrome privacy tab

**Single purpose:**
Rounds prices displayed on web pages to round numbers, so small price
differences are easier to ignore while shopping.

**Permission justification: `storage`**
Saves the user's four settings (on/off, rounding level, round-at-checkout,
and sites where the extension is turned off). No page content or browsing
data is stored.

**Permission justification: host permission (`https://*/*`, content script)**
Prices appear on any shopping, travel or classifieds site, so the content
script must run on every https page to find and round them. It changes only
the text of money amounts, makes no network requests, and sends no data
anywhere.

**Remote code:** No, I am not using remote code.

**Data usage:** check none of the data types. Certify all three disclosures
(not sold, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:**
https://github.com/mlissner/kinda-same/blob/main/PRIVACY.md

## Firefox

- **License:** MIT
- **Privacy policy:** paste the contents of PRIVACY.md
- **Data collection:** the manifest declares `none`.
