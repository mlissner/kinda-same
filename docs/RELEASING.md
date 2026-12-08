# Releasing

Releases are automated. The only manual step is merging a PR.

## How it works

1. **Write conventional commits** (or PR titles, when squash-merging):
   `feat: …` for features, `fix: …` for bug fixes. `docs:`, `chore:`, `ci:`,
   `test:` and `refactor:` don't cause a release.
2. **release-please keeps a release PR open** titled
   `chore(main): release X.Y.Z`. It updates on every push to main, and
   weekly (to pick up auto-merged Dependabot fixes). It holds the version
   bump and the generated `CHANGELOG.md` entry.
3. **Merge the release PR when you want to ship.** It will say the required
   `check` is "expected" and waiting: GitHub doesn't run CI on PRs opened by
   GitHub Actions itself. (It may also offer to "approve workflows to run";
   ignore that.) As a repo admin, tick **Merge without waiting for
   requirements to be met (bypass rules)** and merge. This is safe: the
   release PR only changes the version and changelog, and the Release
   workflow runs the full `npm run check` before building, so nothing is
   published if anything fails. Then the Release workflow:
   - tags `vX.Y.Z` and creates a GitHub release,
   - runs the full check and builds the zips from the tag,
   - attaches the Chrome zip, the Firefox zip, a source zip, and build
     provenance to the GitHub release,
   - uploads to each store whose secrets are configured: the Chrome Web
     Store and Firefox Add-ons (with the source zip). Unconfigured stores
     are skipped with a warning.
4. **Store review.** Each store reviews the update; it usually goes live
   within a few hours to a few days. No action is needed unless a store emails
   you.

Version numbers: `feat` bumps the minor version, `fix` bumps the patch
version, and a breaking change (`feat!:`) bumps the major version. The
first release is 1.0.0.

## The very first release

The stores' APIs can only update an item that already exists, so the first
version of each listing is uploaded by hand:

1. Merge the first release PR. The publish jobs will skip (no secrets yet).
2. Download `kinda-same-chrome-X.Y.Z.zip` and `kinda-same-firefox-X.Y.Z.zip`
   from the GitHub release.
3. Follow [STORE-SETUP.md](STORE-SETUP.md) to create each listing with those
   zips, then add the API secrets.
4. From then on, every merged release PR publishes automatically.

If clicking bypass on each release ever gets annoying, the standard fix is
to run release-please with a GitHub App token instead of `GITHUB_TOKEN`, so
CI runs on the release PR normally. That needs a GitHub App (one-time setup,
no expiring tokens) whose ID and private key are stored as secrets.

## When something goes wrong

- **A publish job failed:** open the failed job's log. It shows the store's
  HTTP response. Common causes:
  - The previous version is still in review. Wait for it to finish, then
    re-run the failed job from the Actions tab.
  - A credential was revoked or deleted. See STORE-SETUP.md to create a
    new one.
  - Chrome says `PUBLISHER_CONDITION_NOT_MET` (for example
    `MISSING_CONTACT_EMAIL` or `UNVERIFIED_CONTACT_EMAIL`): the publisher
    account is missing something. The upload itself succeeded and is
    waiting as a draft. Fix the account in the dashboard (see
    STORE-SETUP.md, step 3), then open the item and click **Submit for
    review**. No new release is needed.
- **Re-publish without a new version:** stores reject a version number
  they've already seen. Fix forward with a `fix:` commit and a new release.
- **Pull a bad release:** use each store's dashboard. Chrome's dashboard can
  roll back to the previous version. On AMO, disable the bad version, then
  ship a fix.

## A fix merged under the wrong commit type

If a PR containing a fix was merged as `docs:` or `chore:`, release-please
won't release it. Edit the **merged** PR's description and add:

```
BEGIN_COMMIT_OVERRIDE
fix: what was fixed
docs: what else changed
END_COMMIT_OVERRIDE
```

Then run the Release workflow from the Actions tab (Run workflow). The
release PR will pick up the fix.

## Dependency updates

Dependabot opens PRs weekly. Minor and patch updates auto-merge once CI
passes. Majors wait for review: read the changelog, check that `npm run
check` passes, and merge. Dependency changes don't reach users until the
next release PR is merged, so you always choose when they ship.
