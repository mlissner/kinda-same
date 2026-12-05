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
here. Look at them before committing.
