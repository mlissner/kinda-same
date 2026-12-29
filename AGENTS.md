# AGENTS.md

Instructions for AI agents (and humans) working on Kinda Same. Read all of it
before changing anything. It is short on purpose.

The project is built and maintained mostly by AI agents, with a human
maintainer who checks in rarely. Optimize for that: changes must be safe to
make without deep context, easy to verify, and hard to get subtly wrong. When
a rule here conflicts with a general best practice, follow this file.

Keywords: **MUST** and **MUST NOT** are hard rules. **SHOULD** is the strong
default; deviate only with a reason you write down in the PR. **WON'T** lists
things this project has decided not to do. Don't propose them unless the
maintainer asks.

## What this is

A Chrome and Firefox extension that rounds prices on web pages so that small
differences disappear: $778 and $802 both show as $800. The bigger the
amount, the bigger the rounding. It has one popup with four settings: on/off,
level (Gentle/Normal/Aggressive), "round at checkout", and per-site
disabling.

## Map

| Path | What it is |
| --- | --- |
| `src/core/round.ts` | The rounding curve. Pure math. |
| `src/core/money.ts` | Finding money in text and re-formatting it. Pure strings. |
| `src/core/sensitive.ts` | Sites it never runs on (banks, government, email, enterprise tools). Feeds the manifest's `exclude_matches` and `exclude_globs`. |
| `src/core/banks.ts` | Generated list of the 1,000 largest US banks' websites. Don't edit by hand. |
| `src/content/engine.ts` | Walks the DOM, rewrites price text, restores it. |
| `src/content/index.ts` | Content-script entry: settings, SPA navigation, the one message. |
| `src/content/checkout.ts` | Guessing whether a URL is a cart/checkout page. |
| `src/settings.ts` | Settings shape, defaults, validation, storage. |
| `src/popup/` | The popup (Alpine CSP build + Tailwind). |
| `scripts/manifest.ts` | The manifest, generated per browser. **Permissions live here.** |
| `scripts/policy.ts` | Security checks run in CI. |
| `scripts/build.ts` | Build and zip. |
| `scripts/publish/` | Store upload scripts (Node built-ins only). |
| `scripts/curve.ts` | Prints the rounding table, for tuning. |
| `scripts/banks.ts` | Regenerates `src/core/banks.ts` from the FDIC's BankFind API. Run by hand. |
| `test/` | Unit tests and HTML fixtures (see `test/fixtures/README.md`). |
| `PERMISSIONS.md` | Why each permission exists. Checked by `npm run policy`. |
| `docs/` | Developing, releasing, one-time store setup (with listing text), and fixing a site problem (`FIX-A-SITE.md`). |

## Commands

```sh
npm ci            # install (scripts disabled by .npmrc)
npm run check     # typecheck + tests + build + policy. The gate for everything.
npm run curve     # print the rounding table; add amounts: npm run curve -- 778 802
npm test          # tests only
npm run build     # dist/ zips only
```

## Rules

### Permissions and security

The extension runs on every https page a person visits. A mistake here
harms every user, so these rules are the strictest in the file.

- You **MUST NOT** add, broaden, or change a permission, host match,
  `content_security_policy`, or any other manifest key without the human
  maintainer's explicit approval in the PR or issue.
- When a permission is approved, you **MUST** add a `` ### `name` `` entry to
  `PERMISSIONS.md` in the same change. The entry answers: what it grants, why
  we need it (which feature breaks without it), which narrower alternatives
  were considered and why they fail, and what users see at install.
  `npm run policy` fails the build if an entry is missing or stale.
- When a permission is removed, you **MUST** remove its entry from
  `PERMISSIONS.md` and add it to the "Deliberately not requested" list if it
  might be re-added by reflex.
- You **MUST** prefer the narrowest option that works. Example from this
  codebase: the popup needs the current site's hostname. Instead of
  requesting `tabs` or `activeTab`, it asks our own content script by
  message. Look for that kind of solution first.
- You **MUST NOT** weaken, skip, or delete a check in `scripts/policy.ts` to
  get a change through. If a check blocks legitimate work, stop and ask the
  maintainer.
- The content script **MUST** change pages only by assigning `Text.data`. It
  **MUST NOT** use `innerHTML`, `outerHTML`, `insertAdjacentHTML`,
  `document.write`, create elements, or write attributes.
- The extension **MUST NOT** make network requests, load remote code or
  remote resources, use `eval`/`new Function`/string timers, or add
  telemetry of any kind.
- You **MUST** treat page content, storage contents, and messages as
  untrusted input. Validate shape and type before use (see `sanitize()` in
  `src/settings.ts`).
- The content script **MUST NOT** read or change form fields, `<select>`
  options, or editable content.
- Alpine templates **MUST NOT** use `x-html` (it assigns `innerHTML`).
  `npm run policy` enforces this.
- Third-party code **MUST** ship exactly as published. You **MUST NOT**
  patch, rewrite, or vendor-modify a dependency at build time; that's
  surprising, and reviewers can't check it against the original. The bundle
  scan in `scripts/policy.ts` allows exactly one known line of Alpine (its
  `x-html` directive). If an Alpine update changes that line, CI fails:
  confirm the new code is still unreachable (we never use `x-html`), then
  update the exact string. Never widen it to a pattern.

### Dependencies and supply chain

- You **MUST NOT** add a runtime dependency (one that ships in the extension)
  without the maintainer's approval. The allowlist is in `scripts/policy.ts`.
  Today there is exactly one: `@alpinejs/csp`.
- You **SHOULD NOT** add dev dependencies. Prefer Node built-ins or a few
  lines of code: `scripts/zip.ts` exists so we don't need a zip package.
  Every dependency is attack surface and future maintenance.
- All dependency versions **MUST** be exact (no `^` or `~`) and the lockfile
  **MUST** be committed. `.npmrc` enforces exact saves and disables install
  scripts; don't change those settings.
- GitHub Actions **MUST** be pinned to a full commit SHA with the version in a
  comment (`uses: actions/checkout@<sha> # v7.0.1`). Dependabot keeps them
  current.
- Every workflow job **MUST** declare the minimum `permissions:` it needs,
  with `permissions: {}` at the top of the workflow. Checkouts **MUST** use
  `persist-credentials: false`. Workflows **MUST NOT** use
  `pull_request_target`, and **MUST NOT** interpolate untrusted values
  (PR titles, branch names, issue text) directly into `run:` scripts; pass
  them through `env:`.
- `scripts/publish/*` **MUST** use only Node built-ins, and publish jobs
  **MUST NOT** run `npm ci`. This keeps third-party code out of any process
  that can see a store secret.
- Store secrets **MUST** stay in the `stores` GitHub environment, and each
  publish job **MUST** receive only its own store's secrets.
- Only the `publish-chrome` job may have `id-token: write` (keyless Chrome
  Web Store auth). You **MUST NOT** go back to a downloaded service account
  key, and **MUST NOT** loosen the Workload Identity provider's condition
  (this repo's ID, the `stores` environment, `main`) in the setup docs.

### Behavior

- When unsure whether a number is a price, the code **MUST** leave it alone.
  A missed price is harmless; a mangled phone number, address, or "$1.2M" is a
  bug. Prefer false negatives.
- Price ranges ("$10–$20", "$10 to $20") **MUST** be left untouched. This was
  the maintainer's explicit decision.
- The extension **MUST NOT** run on banks and other financial accounts,
  government sites (`.gov` and equivalents), email, social media, or
  productivity and enterprise tools (Gmail, Outlook, AWS, Slack, ...). This
  was the maintainer's explicit decision. `src/core/sensitive.ts` holds the
  list (which becomes the manifest's `exclude_matches`) and the hostname
  heuristics. Adding sites to it is always fine and needs no
  approval; removing a site or loosening a heuristic needs the maintainer's.
  One exception, also the maintainer's call: Facebook Marketplace
  (`/marketplace` on facebook.com) still rounds. Such path exceptions live
  in `SENSITIVE_PATH_EXCEPTIONS`; those domains are left out of the
  manifest and filtered at run time. Adding one needs approval.
  Never list a whole shopping domain (`amazon.com`, `google.com`): list the
  tool's own host (`aws.amazon.com`, `mail.google.com`).
- `src/core/banks.ts` is generated by `node scripts/banks.ts` (FDIC data,
  the 1,000 largest US banks). Don't edit it by hand. When regenerating,
  review the diff for bank websites that are really a brand's shopping site
  (like `bmwusa.com` for BMW Bank) and add them to `SKIP` in the script.
- The rounding curve **MUST** stay monotonic: a larger price can never show
  as a smaller one. There's a test for this; don't weaken it.
- Changing curve numbers (`FRACTION`, `WHOLE_UNITS_FROM`, the multipliers)
  **MUST** come with an updated table in `test/round.test.ts`. Paste the
  output of `npm run curve` into the PR description.
- You **SHOULD** keep the settings to the current four. Every new setting
  needs the maintainer's approval.

### Testing

- Before calling any change done, you **MUST** run `npm run check` and it
  **MUST** pass.
- Every bug fix in price detection or DOM handling **MUST** add a regression
  case: a unit case in `test/money.test.ts`, or an HTML fixture in
  `test/fixtures/` copied (and trimmed) from the real site. See
  `test/fixtures/README.md`.
- You **MUST NOT** delete or loosen an existing test to make a change pass,
  unless the maintainer agreed the old behavior was wrong. Say so in the PR.
- UI changes **SHOULD** be checked by loading `dist/chrome` as an unpacked
  extension (see `docs/DEVELOPING.md`) and looking at the popup in both light
  and dark mode.

### Commits, versions, releases

- Commit messages and PR titles **MUST** follow Conventional Commits
  (`feat:`, `fix:`, `docs:`, `chore:`, `ci:`, `test:`, `refactor:`).
  release-please uses them to pick the next version and write the changelog:
  `feat` → minor, `fix` → patch, `feat!`/`BREAKING CHANGE` → major. Other
  types don't trigger a release.
- A PR that changes behavior users can see **MUST** be titled `fix:` or
  `feat:`, even if it is mostly docs or tests. A `docs:` title on a PR that
  also fixes a bug means the fix never ships. If that happens, recover with
  a commit override (see docs/RELEASING.md).
- You **MUST NOT** edit `version` in `package.json`, `CHANGELOG.md`, or
  `.release-please-manifest.json` by hand. release-please owns them.
- Merging the release PR publishes to the stores automatically. You **MUST
  NOT** merge the release PR yourself; that is the maintainer's call.
- You **MUST NOT** change `GECKO_ID` in `scripts/manifest.ts`. Firefox ties
  the store listing to it forever.
- You **MUST NOT** rename the `check` job in `.github/workflows/ci.yml`. It is
  the required status check in the repository ruleset.

### Code style

- You **SHOULD** write comments that explain *why*, especially for anything
  security-related or non-obvious. The next reader is probably another model
  with no context.
- You **SHOULD** keep `src/core/` free of DOM and browser APIs so it stays
  trivially testable.
- You **SHOULD** make the smallest change that solves the problem. Don't
  refactor working code without a reason.
- Shipped code **MUST NOT** be minified. Store reviewers read it.

### Documentation

- When behavior, setup, or a decision changes, you **MUST** update the
  relevant doc (`README.md`, `PERMISSIONS.md`, `docs/*`, or this file) in the
  same change.
- If something in this file turns out to be wrong, fix it in the same change
  and say so in the PR.

## WON'T

The project has decided against these. Don't build them or suggest them
unless the maintainer brings it up.

- **Currency conversion or exchange rates.** That would need network access.
- **Analytics, telemetry, crash reporting, or "phone home" of any kind.**
- **An options page, accounts, or sync beyond `storage.sync`.**
- **A background service worker.** Nothing needs it, and it would add a
  privileged context.
- **Running on `http://` pages, inside iframes, or on `file://` URLs.**
- **Rounding price ranges.**
- **Showing the original price on hover, or marking rounded prices.** The
  maintainer chose silent replacement.
- **Auto-merging major dependency updates, or publishing without a human
  merging the release PR.**
- **Minified or obfuscated builds.**
- **Publishing to the Edge Add-ons store.** See "Why there's no Edge
  Add-ons listing" in README.md.
- **Shadow DOM traversal.** Not supported today; it may be added later if
  real sites need it, but it is not a priority.

## When to stop and ask the maintainer

- Any permission, manifest, CSP, or policy-check change.
- Any new dependency, runtime or dev.
- Any new setting or UI element.
- A store rejected a release, or a store API changed.
- A test that encodes a maintainer decision (ranges, silent replacement, the
  curve table) seems wrong.
- Anything that needs a secret, a store dashboard, or repository settings.
