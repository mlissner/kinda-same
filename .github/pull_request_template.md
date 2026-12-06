<!--
Title: Conventional Commits. Use `fix:` or `feat:` if users will notice the
change (even if it's mostly tests or docs); otherwise the change never ships.

Fixing a site problem? docs/FIX-A-SITE.md has the steps and a prompt for an
AI coding agent.
-->

Fixes #

## What and why

<!-- The problem, its root cause, and what changed. -->

## Checklist

- [ ] `npm run check` passes.
- [ ] Price detection or page handling changed: there's a regression fixture
      in `test/fixtures/` (from the real site, trimmed, no personal data) or
      a unit case in `test/money.test.ts`, and it failed before the fix.
- [ ] No existing test or policy check was loosened or removed.
- [ ] No permission, manifest, CSP or dependency changes, or the maintainer
      approved them in: #
- [ ] Rounding curve changed: `npm run curve` output is pasted below.
- [ ] Docs updated if behavior or setup changed.
