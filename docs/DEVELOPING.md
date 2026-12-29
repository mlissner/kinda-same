# Developing

## Setup

```sh
nvm use      # Node 24 (from .nvmrc)
npm ci       # .npmrc disables install scripts; that's intentional
npm run check
```

`npm run check` runs, in order: `tsc` (typecheck), `vitest` (tests),
the build, and `scripts/policy.ts` (security rules). CI runs the same
command, so if it passes locally it should pass in CI.

## Load the extension

After `npm run build`:

- **Chrome or Edge:** go to `chrome://extensions` (or `edge://extensions`),
  turn on Developer mode, click **Load unpacked**, and pick `dist/chrome`.
- **Firefox:** go to `about:debugging#/runtime/this-firefox`, click **Load
  Temporary Add-on**, and pick any file inside `dist/firefox` (for example
  `manifest.json`). It stays loaded until Firefox restarts.

After rebuilding, click the reload icon on the extension's card, then reload
the page you're testing.

## Test builds from any branch

Every CI run uploads `kinda-same-chrome-X.Y.Z.zip` and
`kinda-same-firefox-X.Y.Z.zip` as artifacts. Open the run in the repo's
Actions tab and download one:

- **Firefox:** in `about:debugging`, click **Load Temporary Add-on** and
  pick the downloaded zip itself.
- **Chrome:** unzip it, then **Load unpacked** the folder.

For released versions, the same zips are attached to each
[GitHub release](https://github.com/mlissner/kinda-same/releases).

Watch out for zips of zips. A file like `release.zip` that *contains*
`kinda-same-*.zip` files is a GitHub download wrapper, not an extension.
Firefox reports it as corrupt. Open it and use the zip inside.

## How it works

1. `src/content/index.ts` loads settings and decides whether to run on this
   page (on/off, per-site list, checkout rule). On banks, government sites,
   email, social media and enterprise tools (`src/core/sensitive.ts`) it never
   starts at all; most
   of those are also excluded in the manifest, so the browser doesn't even
   inject it.
2. `src/content/engine.ts` walks the page's text nodes and groups the ones
   inside the same block into "runs". Many sites split one price across
   elements (`<span>$</span><span>778</span><sup>99</sup>`); the run's joined
   text is `$778.99`.
3. `src/core/money.ts` finds money amounts in a run's text. It records how
   each number is written (decimal separator, grouping) and marks ranges.
4. `src/core/round.ts` rounds each amount (see below).
5. The engine writes the rounded number back into the first text node of the
   old number and blanks the rest. It remembers every original so it can
   restore the page, and a `MutationObserver` handles prices that load later.

## The rounding curve

For each level there is a fixed, sorted "ladder" of round values. A price is
rounded to the nearest rung. The rung spacing grows with the amount: each
rung is the next multiple of the largest nice step (1, 5, 10, 25, 50, 100,
250, 500, …) that is at most `FRACTION[level]` × the amount. From $2 up,
results are always whole units.

The ladder makes rounding **monotonic**: a more expensive item can never
show as cheaper. Rounding each amount to a step chosen from that amount
alone is not monotonic. Where the step jumps from 50 to 100, $830 would show
as $850 but $840 as $800.

To tune:

```sh
npm run curve                  # the default table
npm run curve -- 778 802 4.37  # your own amounts
```

Edit `FRACTION` (or `WHOLE_UNITS_FROM`) in `src/core/round.ts`, re-run, and
update the expected table in `test/round.test.ts` in the same commit.

## When a site breaks

Users report these with the "Problem on a website" issue template
(`.github/ISSUE_TEMPLATE/site-problem.yml`), which asks for the HTML.
[FIX-A-SITE.md](FIX-A-SITE.md) has the full process and a prompt for AI
agents.

1. Find the smallest piece of the site's HTML that shows the problem (use
   the browser's Inspect → Copy outerHTML).
2. Add it as a fixture in `test/fixtures/` with `data-expect` attributes (see
   `test/fixtures/README.md`). Watch it fail.
3. Fix the code until `npm run check` passes.

## The list of bank websites

`src/core/banks.ts` holds the websites of the 1,000 largest US banks by
assets, and Kinda Same never runs on them. It is generated from the FDIC's
public BankFind API:

```sh
node scripts/banks.ts
```

Run it by hand now and then (once a year is plenty), review the diff, and
run `npm run check`. If a bank's listed website is really a brand's shopping
site (BMW Bank lists `bmwusa.com`), add it to `SKIP` in the script so it
isn't excluded.
