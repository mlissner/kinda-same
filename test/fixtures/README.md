# Engine fixtures

Each `.html` file is a snippet of a real-world page structure. The engine
test rounds it at the **Normal** level, then checks every element that has a
`data-expect` attribute: the element's text (whitespace collapsed) must equal
the attribute's value.

To add a regression case for a site that breaks:

1. Copy the smallest piece of the site's HTML that shows the problem.
   Remove scripts, tracking attributes and anything personal.
2. Put it in a new file here, named after the site or the pattern.
3. Add `data-expect="..."` to the elements whose text you want checked.
   Use `data-expect` with the *original* text to assert that something is
   left alone.
