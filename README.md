# Kinda Same

**Round prices so small differences disappear while you shop.**

Comparing two flights at $778 and $802? They're both about $800, so that's what
Kinda Same shows. A $24 difference on an $800 ticket isn't worth your
attention. A $4.37 widget becomes $4: small prices get small rounding, big
prices get big rounding.

<table>
  <tr>
    <th>Without Kinda Same</th>
    <th>With Kinda Same</th>
  </tr>
  <tr>
    <td><img src="docs/images/before.png" alt="Flight results showing $778, $802, $849 and $1,340, and products at $189.99, $24.95 and €47,50" width="400"></td>
    <td><img src="docs/images/after.png" alt="The same results showing $800, $800, $850 and $1,300, and products at $190, $25 and €50" width="400"></td>
  </tr>
</table>

The two cheapest flights now look the same, because for most people they
are: pick the one with the better times.

| You see | Gentle | Normal | Aggressive |
| --- | --- | --- | --- |
| $4.37 | $4 | $4 | $4 |
| $47 | $47 | $45 | $50 |
| $778 | $775 | $800 | $800 |
| $802 | $800 | $800 | $800 |
| $1,340 | $1,350 | $1,300 | $1,250 |
| $23,850 | $24,000 | $25,000 | $25,000 |

It works with dollars (US, Canadian, Australian and others), euros, pounds,
yen, rupees, francs, kronor, złoty and more, in their local formats
(`$1,234.56`, `1.234,56 €`, `CHF 1'234.50`, `₹1,23,456`). It doesn't need to
know which currency a price is in, because rounding is relative to the size
of the number.

## Install

- **Chrome:** Chrome Web Store *(link once published)*
- **Firefox:** Firefox Add-ons *(link once published)*
- **Edge, Brave, Opera, Vivaldi:** install from the Chrome Web Store link.
  (Edge asks once to "Allow extensions from other stores".)

## Use

Click the toolbar icon:

<p>
  <img src="docs/images/popup-light.png" alt="The Kinda Same popup in light mode: on/off switch, Gentle/Normal/Aggressive picker with examples, round at checkout switch, and a Turn off here button for the current site" width="280">
  <img src="docs/images/popup-dark.png" alt="The same popup in dark mode" width="280">
</p>

- **On/off.** Turning it off restores the page's original prices immediately.
- **Rounding:** Gentle, Normal or Aggressive. The popup shows examples.
- **Round at checkout:** on by default. Turn it off to see exact amounts on
  cart and checkout pages.
- **Turn off here:** disable Kinda Same on the current site. Turned-off sites
  are listed in the popup, where you can turn them back on.

Rounding goes to the *nearest* round number, so a rounded price can be a
little higher or a little lower than the real one: $778 shows as $800 and
$802 also shows as $800. A more expensive item never shows as cheaper than a
less expensive one.

It never runs on banks and other financial sites, government sites (`.gov`
and their equivalents abroad), email, social media, or work tools like
Google Docs, Microsoft 365, AWS, Slack or Salesforce. Numbers there are
your own money and records, not prices to compare, so the browser doesn't
even load Kinda Same on them.

It deliberately leaves some things alone: price ranges ("$10–$20"),
abbreviated amounts ("$1.2M"), numbers without a currency sign, text you're
typing, and form fields.

If it misses a price or changes something it shouldn't, please
[open an issue](https://github.com/mlissner/kinda-same/issues/new/choose).
The form explains how to copy the bit of the page that shows the problem.
To fix one yourself, see [docs/FIX-A-SITE.md](docs/FIX-A-SITE.md).

## Privacy

Kinda Same collects nothing, sends nothing, and makes no network requests.
Your settings are stored in your browser's extension storage, synced by your
browser if you have sync on. See [PRIVACY.md](PRIVACY.md) and
[PERMISSIONS.md](PERMISSIONS.md), which explains each permission it asks for
and why.

## Why there's no Edge Add-ons listing

Microsoft Edge installs extensions from the Chrome Web Store, so Edge users
are already covered. A separate Edge Add-ons listing would add no features
and would cost real maintenance: Microsoft's publishing API keys expire
about every 72 days and can only be renewed by hand, which would break
automatic releases a few times a year. This project is designed to need
almost no maintenance, so we publish to the Chrome Web Store and Firefox
Add-ons only. Please don't open issues asking for an Edge listing.

## Development

```sh
nvm use          # Node 24
npm ci
npm run check    # typecheck, tests, build, security policy
```

Then load `dist/chrome` or `dist/firefox` in your browser. See
[docs/DEVELOPING.md](docs/DEVELOPING.md) for details, including how to tune
the rounding curve.

Releases are automated: merging the release PR publishes to the stores. See
[docs/RELEASING.md](docs/RELEASING.md). One-time store setup is in
[docs/STORE-SETUP.md](docs/STORE-SETUP.md).

This project is maintained mostly by AI agents. Their rules are in
[AGENTS.md](AGENTS.md), and they apply to humans too.

## License

[MIT](LICENSE)
