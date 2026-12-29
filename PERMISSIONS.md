# Permissions

Kinda Same asks for as little as possible. This file lists every permission
and host match the extension requests, why it needs each one, and what it
deliberately does *not* request.

This file is checked by `npm run policy` (run in CI): every `### \`name\``
heading below must match a permission or content-script match in
[`scripts/manifest.ts`](scripts/manifest.ts), and vice versa. Adding a
permission without an entry here fails the build. See the permission rules in
[AGENTS.md](AGENTS.md).

Each entry answers four questions:

1. **What it grants.**
2. **Why we need it.** The feature that stops working without it.
3. **Narrower alternatives.** What we considered instead, and why it didn't work.
4. **What users see.** The install warning, if any.

## Requested

### `storage`

- **What it grants:** access to `chrome.storage`, the extension's own private
  storage area. It doesn't grant access to any website's data.
- **Why:** to save the four settings (on/off, rounding level, "round at
  checkout", disabled sites). We use `storage.sync` so the settings follow the
  user's browser profile across devices. No prices, pages or browsing history
  are ever stored.
- **Narrower alternatives:** none. Without it, settings would reset every time
  the browser restarts. Page `localStorage` is not an option: it belongs to
  each website, and the website could read it.
- **What users see:** no install warning.

### `https://*/*`

- **What it grants:** our content script (`content.js`) runs on every `https`
  page and can read and change that page's text.
- **Why:** this is the core feature. Prices appear on any shop, airline,
  hotel or classifieds site, and we can't know the list in advance. The
  script makes no network requests, sends nothing anywhere, and only changes
  the text of money amounts.
- **Narrower alternatives:**
  - *A list of shopping sites:* it would always be incomplete, and keeping it
    current would need regular maintenance. The project is designed for rare
    maintenance.
  - *`activeTab` (run only when the user clicks the icon):* no install
    warning, but the user would have to click on every page and again after
    every navigation. That defeats the purpose.
  - *`<all_urls>`:* broader than needed. It adds `http://`, `file://` and
    others. Shops are served over https, so we leave plain http out.
- **What users see:** a "read and change your data on all websites" style
  warning at install. Users can also restrict site access in the browser's
  extension settings. The extension keeps working on the sites they allow.

## Deliberately not requested

These are listed so that nobody adds them by reflex. Adding any of them
requires a new entry above and the maintainer's approval (see AGENTS.md).

- **`tabs`:** not needed. The popup gets the current site's hostname by
  asking our own content script in that tab (`chrome.tabs.sendMessage`),
  which needs no permission. `tabs` would expose the URL of every tab.
- **`activeTab`:** not needed, for the same reason.
- **`host_permissions`:** not needed. We never fetch anything, and content
  scripts get their page access from their `matches`.
- **`scripting`:** not needed. The content script is declared in the
  manifest, never injected at runtime.
- **`webRequest`, `declarativeNetRequest`, `cookies`, `history`:** we never
  look at network traffic, cookies or history.
- **A background service worker:** not needed. The popup writes settings and
  the content script reads them; nothing needs to run in the background.
  Leaving it out removes a whole privileged context.
- **`web_accessible_resources`:** not needed. Pages can't load anything from
  the extension, which also keeps the extension from being fingerprinted.
- **`externally_connectable`:** not needed. No website or other extension can
  message us.

## Other security settings in the manifest

These aren't permissions, but they're part of the same contract:

- **Content Security Policy for extension pages:** `default-src 'none';
  script-src 'self'; style-src 'self'; img-src 'self'; object-src 'none';
  base-uri 'none'; form-action 'none'`. The popup can load only files that
  ship inside the extension, and it can't open network connections.
- **`exclude_matches`:** the content script is never injected on banks and
  other financial accounts, government sites (all of `.gov` and `.mil`,
  and government domains like `gov.uk` and `canada.ca`), email, social
  media (Facebook, Instagram, X, Reddit, TikTok and so on; Facebook
  Marketplace still rounds, so facebook.com is filtered by path in the
  content script instead of here), or
  productivity and enterprise tools (Gmail, Outlook, Microsoft 365, AWS
  and other cloud consoles, Slack, Salesforce, payroll and accounting tools,
  and so on). The list lives in
  [`src/core/sensitive.ts`](src/core/sensitive.ts), plus the websites of the
  1,000 largest US banks in [`src/core/banks.ts`](src/core/banks.ts),
  generated from FDIC data by `scripts/banks.ts`. The numbers on those
  sites are the user's own money, not prices to compare, so we don't touch
  them, and the extension doesn't need to see those pages at all. This only
  narrows `https://*/*`; it grants nothing.
- **`exclude_globs`:** also never injected on hosts whose name starts with
  `mail.`, `webmail.`, `console.`, `admin.`, `portal.`, `intranet.`, `sso.`
  and similar, at any company. Generated from the same file. Like
  `exclude_matches`, it only narrows. Hostnames that merely *contain* "bank"
  or end in a credit-union suffix can't be expressed as a glob without also
  matching page paths (a "powerbank" product), so the content script checks
  those itself at startup and stays idle.
- **`all_frames: false`:** the content script runs only in top-level pages,
  not in embedded frames (which are mostly ads and payment widgets).
- **`data_collection_permissions: none` (Firefox):** we declare to Mozilla
  that we collect no data, because we don't.
