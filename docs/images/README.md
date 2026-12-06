# Screenshots

The README's screenshots are captured from the real built extension by
`capture.mjs`, using a demo shop page with made-up airlines and products.
Regenerate them whenever the popup or rounding changes visibly.

`playwright-core` is intentionally **not** a project dependency (see
AGENTS.md). Install it in a scratch folder outside the repo, and use a
Chromium build that allows `--load-extension` (Playwright's Chromium does;
branded Google Chrome doesn't):

```sh
mkdir -p /tmp/pw && (cd /tmp/pw && npm init -y >/dev/null && npm i --ignore-scripts playwright-core)
npx --prefix /tmp/pw playwright-core install chromium   # if you don't have one
npm run build
PLAYWRIGHT_DIR=/tmp/pw CHROMIUM=/path/to/chromium/chrome node docs/images/capture.mjs
```

It writes `before.png`, `after.png`, `popup-light.png` and `popup-dark.png`
here, plus the store listing images in `store/` (screenshots at 1280×800
and Chrome promo tiles at 440×280 and 1400×560). The store images are JPEG
because the Chrome Web Store rejects PNGs with transparency. Look at all of
them before committing: a price that isn't rounded in the "With" image is
a bug.
