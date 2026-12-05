# Security

Please report security problems privately through GitHub's
[private vulnerability reporting](https://github.com/mlissner/kinda-same/security/advisories/new)
rather than a public issue.

## How the extension is hardened

- **Minimal permissions:** `storage`, plus a content script on `https://*/*`.
  Every permission is justified in [PERMISSIONS.md](PERMISSIONS.md), and CI
  fails if the manifest and that file disagree.
- **No network access, no remote code.** A strict Content Security Policy on
  the popup blocks network connections and remote resources.
- **Text-only page changes:** the content script only assigns `Text.data`.
  It never parses HTML, creates elements, or writes attributes. No
  `innerHTML` exists anywhere in the shipped code, including third-party
  code (the build patches Alpine's `x-html` directive to use `textContent`).
- **No background service worker** and no externally reachable message
  handlers.
- **Automated policy checks** (`scripts/policy.ts`) block dangerous APIs in
  source and in the shipped bundles.

## Supply chain

- One runtime dependency (`@alpinejs/csp`), allowlisted in CI.
- Exact version pins, a committed lockfile, `npm audit signatures` in CI, and
  npm install scripts disabled.
- GitHub Actions pinned to commit SHAs, with least-privilege job permissions
  and no dependency caching.
- Dependabot proposes only versions that are at least 7 days old (30 for
  majors). Minor and patch updates auto-merge after CI passes. **Nothing
  reaches users until a human merges the release PR.**
- Store credentials live in a protected GitHub environment. Each publish job
  sees only its own store's secret, and the publish scripts use only Node
  built-ins, so no third-party code runs alongside a secret.
- Release zips carry GitHub build-provenance attestations. Verify one with
  `gh attestation verify kinda-same-chrome-X.Y.Z.zip --repo mlissner/kinda-same`.
