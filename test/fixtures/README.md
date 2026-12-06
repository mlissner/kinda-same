# Engine fixtures

Each `.html` file is a snippet of a real-world page structure. The engine
test rounds it at the **Normal** level, then checks every element that has a
`data-expect` attribute: the element's text (whitespace collapsed) must equal
the attribute's value.

Most fixtures start as an issue filed with the "Problem on a website"
template, which asks the reporter for exactly this HTML. For the whole
process, including a prompt for AI agents, see
[docs/FIX-A-SITE.md](../../docs/FIX-A-SITE.md).

## Adding a fixture for a site that breaks

1. **Get the HTML.** Turn Kinda Same off and reload, so you copy the page's
   original prices. Right-click the price → Inspect, select an element that
   holds the price *and* its neighbors (label, currency sign, "was" price),
   then Copy → Copy outerHTML.
2. **Trim it.** Keep the elements and nesting that matter; delete scripts,
   images, `data-*` tracking attributes, long class lists, and anything
   personal (names, addresses, order numbers). Fixtures are public.
3. **Save it** as a new file here, named after the site or the pattern
   (`amazon-search-result.html`, `label-before-price.html`). Start with an
   HTML comment saying where it came from, when, and what's special about it.
4. **Mark the expectations.** Add `data-expect="…"` to the elements to check,
   with the text you expect at the **Normal** level. `npm run curve -- 1249`
   prints what an amount rounds to. To assert that something is left alone,
   use the *original* text.
5. **Watch it fail** with `npm test`, fix the code, and run `npm run check`.
   Put the fixture and the fix in the same pull request.

## Example

```html
<!-- Flex row on a European shop (2026-12): label and price are sibling
     elements with no space between them. -->
<div><span>Fahrrad, Berlin</span><b data-expect="1.200 €">1.249,00 €</b></div>
<!-- Not a price: must stay as is. -->
<div><span>Model</span><b data-expect="1234">1234</b></div>
```

`data-expect` compares the element's whole text content, including any
children. When the site keeps a hidden copy of the price inside the same
element (Amazon does), the expected text contains both copies, like
`$65$65`.
