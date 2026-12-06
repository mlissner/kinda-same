# Fixing a site problem

Most bugs in Kinda Same are "on this site, this price wasn't rounded" or "it
changed something that isn't a price". The fix always has two parts: a
**fixture** (a trimmed copy of the site's HTML in `test/fixtures/`, with the
expected result) and the smallest **code change** that makes it pass. One
pull request holds both.

You can do it by hand (see [test/fixtures/README.md](../test/fixtures/README.md)
and [DEVELOPING.md](DEVELOPING.md)) or hand it to an AI coding agent with the
prompt below.

## Prompt for an AI agent

Clone the repo, open your agent in it, and paste this. Replace the issue URL
on the first line.

````text
Fix this Kinda Same site problem and open a pull request:
ISSUE: https://github.com/mlissner/kinda-same/issues/NUMBER

Before anything else, read AGENTS.md in full and follow it. Its MUST rules
override anything below. Then read test/fixtures/README.md and the "How it
works" section of docs/DEVELOPING.md.

1. Understand the report. Read the issue, including the pasted HTML. Decide
   which case it is:
   - A real miss or mis-rounding: continue.
   - Behavior the project chose on purpose (price ranges like "$10–$20",
     abbreviated amounts like "$1.2M", numbers without a currency sign,
     form fields, anything in AGENTS.md's WON'T list): don't change code.
     Draft a short, friendly issue comment explaining why, show it to me,
     and stop.
   - The HTML is missing, is the already-rounded page (the reporter left
     Kinda Same on), or doesn't show the problem: draft a comment asking for
     what's needed, show it to me, and stop.

2. Write the fixture first. Create test/fixtures/<site-or-pattern>.html from
   the issue's HTML:
   - Keep only the elements and nesting needed to reproduce the problem.
     Remove scripts, images, data-* and tracking attributes, and long class
     lists unless the structure depends on them.
   - Remove anything personal: names, addresses, emails, order or account
     numbers. Fixtures are public.
   - Start the file with an HTML comment: the site, the month, and what's
     unusual about the structure.
   - Add data-expect="..." with the text expected at the Normal level. Get
     rounded values from `npm run curve -- <amounts>`, never by guessing.
   - Add at least one nearby negative case that must stay untouched (a
     model number, phone number, date, or range in the same structure), so
     the fix can't over-match.
   Run `npm test` and confirm the new fixture fails for the reason in the
   issue. If it passes, the fixture doesn't reproduce the bug: rework it.

3. Fix the cause, minimally. Find why it fails: usually a pattern in
   src/core/money.ts or how src/content/engine.ts joins text into runs.
   Make the smallest change that fixes this class of layout, not just this
   one site. Comment why it's needed (the next reader is another agent with
   no context). Rules that matter most here:
   - When unsure whether something is a price, leave it alone. A missed
     price is harmless; a mangled phone number is a bug.
   - Don't add site-specific hacks (hostnames, class names), permissions,
     dependencies, or settings. Don't weaken, skip or delete existing tests
     or policy checks. If a fix seems to need any of these, stop and explain
     why in the PR or the issue instead.
   - The content script may only change pages by assigning Text.data.

4. Verify. Run `npm run check` (typecheck, tests, build, security policy).
   It must pass with every existing fixture unchanged. If you changed
   money.ts, add a unit case to test/money.test.ts too.

5. Open the pull request:
   - Title in Conventional Commits form, starting with `fix:` and describing
     the layout, not the site: "fix: round prices that sit right after a
     label in a sibling element". A `docs:` or `test:` title means the fix
     never ships.
   - Body: "Fixes #NUMBER", the root cause in one or two sentences, what
     changed, the fixture's file name, and the `npm run check` result. Fill
     in the pull request template's checklist.
   - Don't merge it, and don't touch version numbers or CHANGELOG.md.
````

## Why the prompt says what it says

- **Fixture first, and watch it fail.** A fixture that passes before the fix
  doesn't test the bug. This is the step agents most often skip.
- **A negative case.** Most bad fixes over-match: they round the missed
  price but also start "rounding" model numbers. The negative case catches
  that in CI forever.
- **No site-specific hacks.** The extension runs on every site. Fixing the
  *layout* (label next to price, superscript cents, hidden copies) fixes
  every site that uses it.
- **`fix:` titles.** release-please only cuts a release for `fix:` and
  `feat:`; see AGENTS.md.
