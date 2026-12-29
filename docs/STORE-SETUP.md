# Store setup (one time)

You do this once per store. Afterwards, merging a release PR publishes
automatically. Do the stores in any order; each one starts publishing as soon
as its secrets are added. (Why only two stores: see "Why there's no Edge
Add-ons listing" in the README.)

All secrets go in the GitHub **environment** named `stores`. Don't use
repository secrets: those would be visible to every workflow, not just the
publish jobs.

- **Add a secret:** repo → Settings → Environments → `stores` → Add
  environment secret.
- **Who can read them:** the environment is already restricted to the `main`
  branch, so jobs on other branches can't read the secrets.

You'll need these files from the first GitHub release (see
[RELEASING.md](RELEASING.md)): `kinda-same-chrome-X.Y.Z.zip`,
`kinda-same-firefox-X.Y.Z.zip` and `kinda-same-source-X.Y.Z.zip`.

Listing images are ready to upload as-is from `docs/images/store/`:

| File | Size | Use |
| --- | --- | --- |
| `screenshot-1-flights.jpg` | 1280×800 | Screenshot (both stores) |
| `screenshot-2-currencies.jpg` | 1280×800 | Screenshot (both stores) |
| `screenshot-3-popup.jpg` | 1280×800 | Screenshot (both stores) |
| `promo-small.jpg` | 440×280 | Chrome small promo tile |
| `promo-marquee.jpg` | 1400×560 | Chrome marquee promo tile |
| `src/icons/icon-128.png` | 128×128 | Chrome store icon |

Firefox takes its icon from the extension itself.

## Chrome Web Store

### 1. Create the listing

1. Register at <https://chrome.google.com/webstore/devconsole> (one-time fee).
   Turn on 2-Step Verification for the Google account.
2. Create a publisher when the dashboard asks. It also asks whether you're
   a "trader" under the EU Digital Services Act. For a free, non-commercial
   extension, answer **non-trader**. Traders must publish their name,
   address, email and phone number on the listing. Once the publisher
   exists, the dashboard shows your **publisher ID**.
3. On the publisher's **Account** page, enter a **contact email**, save, and
   click the verification link Google emails to it. Without a verified
   contact email the store accepts uploads but refuses to publish them: the
   API fails with `PUBLISHER_CONDITION_NOT_MET` (`MISSING_CONTACT_EMAIL`,
   `UNVERIFIED_CONTACT_EMAIL`), and the upload is left as a draft.
4. Make sure the dashboard is switched to that publisher (top left), not
   your personal account, then click **New item** and upload
   `kinda-same-chrome-X.Y.Z.zip`. If the item ends up under the wrong
   account, transfer it to the publisher from the item's settings; the item
   ID doesn't change.
5. Fill in the **Store listing** tab using [Listing text](#listing-text)
   below. Category: **Shopping**. Upload the store icon, the three
   screenshots and both promo tiles listed above.
6. Fill in the **Privacy** tab:
   - **Single purpose:** Rounds prices displayed on web pages to round
     numbers, so small price differences are easier to ignore while shopping.
   - **`storage` justification:** Saves the user's four settings (on/off,
     rounding level, round-at-checkout, and sites where the extension is
     turned off). No page content or browsing data is stored.
   - **Host permission justification** (content script on `https://*/*`):
     Prices appear on any shopping, travel or classifieds site, so the
     content script must run on every https page to find and round them. It
     is excluded from banks, government sites, email, social media and
     enterprise tools.
     It changes only the text of money amounts, makes no network requests,
     and sends no data anywhere.
   - **Remote code:** No, I am not using remote code.
   - **Data usage:** check none of the data types, and certify all three
     disclosures.
   - **Privacy policy URL:**
     `https://github.com/mlissner/kinda-same/blob/main/PRIVACY.md`
7. Submit for review. Chrome warns about "Broad Host Permissions" and says
   the review may take longer. That's expected: rounding prices on every
   site needs access to every site, and `activeTab` or a list of sites
   can't do that (see PERMISSIONS.md). Submit anyway; the host permission
   justification above is what the reviewer reads.
8. Note the **item ID** (in the item's URL) and the **publisher ID** from
   step 2.

### 2. API access (keyless; nothing expires, nothing to leak)

GitHub Actions signs in to Google with its own short-lived identity token
(Workload Identity Federation), so there is no key file or password. Google
only accepts tokens from this repository's `stores` environment on `main`.
Many Google Cloud organizations block service account keys entirely, and
this works there too.

1. Open <https://console.cloud.google.com>, create a project (for example
   `kinda-same-publish`), and open **Cloud Shell** (the `>_` icon, top
   right).
2. Paste this, with your project ID on the first line:

   ```sh
   PROJECT=kinda-same-publish
   gcloud config set project $PROJECT
   NUMBER=$(gcloud projects describe $PROJECT --format='value(projectNumber)')
   gcloud services enable chromewebstore.googleapis.com iam.googleapis.com \
     iamcredentials.googleapis.com sts.googleapis.com
   gcloud iam service-accounts create cws-publish --display-name='Chrome Web Store publish'
   gcloud iam workload-identity-pools create github --location=global
   # Only this repo (by numeric ID, so a renamed or re-created repo can't
   # match), only its `stores` environment, only on main.
   gcloud iam workload-identity-pools providers create-oidc kinda-same \
     --location=global --workload-identity-pool=github \
     --issuer-uri=https://token.actions.githubusercontent.com \
     --attribute-mapping=google.subject=assertion.sub,attribute.repository_id=assertion.repository_id \
     --attribute-condition="assertion.repository_id=='1485180397' && assertion.repository_owner_id=='236970' && assertion.environment=='stores' && assertion.ref=='refs/heads/main'"
   gcloud iam service-accounts add-iam-policy-binding \
     cws-publish@$PROJECT.iam.gserviceaccount.com \
     --role=roles/iam.workloadIdentityUser \
     --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/1485180397"
   echo "CWS_WORKLOAD_IDENTITY_PROVIDER: projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/kinda-same"
   echo "CWS_SERVICE_ACCOUNT: cws-publish@$PROJECT.iam.gserviceaccount.com"
   ```

   The service account needs no project roles. If an organization policy
   blocks one of these commands, use a project under a personal Google
   account instead; any project works.
3. In the Chrome Web Store dashboard → Account, add the service account's
   email address (the last line printed) as the API service account.
4. Add these `stores` environment secrets:
   - `CWS_WORKLOAD_IDENTITY_PROVIDER`: the first value printed in step 2.
   - `CWS_SERVICE_ACCOUNT`: the second value printed in step 2.
   - `CWS_PUBLISHER_ID`: your publisher ID.
   - `CWS_EXTENSION_ID`: the item ID.

If the first automated release runs while the hand-uploaded version is still
in review, `publish-chrome` fails with "You may not edit or publish an item
that is in review." That's expected. After Google approves it, open the run
in the Actions tab and click **Re-run failed jobs**. GitHub allows re-runs
for 30 days.

If it fails with HTTP 403 "Permission denied on resource
'publishers/…/items/…'", the store doesn't connect the service account to
that item. Check that the item belongs to the publisher in
`CWS_PUBLISHER_ID`, and that the service account email is saved on that
publisher's **Account** page.

The first two aren't secret, but keeping all four together is simpler.

## Firefox Add-ons (AMO)

### 1. Create the listing

1. Sign in at <https://addons.mozilla.org/developers/>.
2. **Submit a New Add-on** → On this site → upload
   `kinda-same-firefox-X.Y.Z.zip`. The validator shows one warning about
   `innerHTML` in `popup.js`; that's expected (see the reviewer notes below).
3. When asked for source code, upload `kinda-same-source-X.Y.Z.zip`.
4. Fill in the listing using [Listing text](#listing-text) below.
   Category: **Shopping**. License: **MIT**. Privacy policy: paste the
   contents of `PRIVACY.md`. Upload the three screenshots listed above.
5. **Notes to reviewer:**

   > Build: Node 24.15+, then `npm ci && npm run build`. The output is in
   > `dist/firefox` and matches the uploaded zip. Code is bundled with esbuild
   > and is not minified. The only third-party runtime code is Alpine.js
   > (`@alpinejs/csp` 3.x, unmodified). The `innerHTML` warning in
   > `popup.js` is Alpine's `x-html` directive, which our templates never
   > use (CI enforces this). The extension makes no network requests.

### 2. API access

Get credentials at <https://addons.mozilla.org/developers/addon/api/key/>
and add these `stores` environment secrets:

- `AMO_JWT_ISSUER`: the "JWT issuer", like `user:12345:67`.
- `AMO_JWT_SECRET`: the "JWT secret".

## Listing text

**Name:** Kinda Same

**Summary** (≤132 characters):

> Rounds prices so small differences disappear while you comparison shop. $778 vs $802? Both about $800.

**Description:**

> Comparison shopping makes you squint at small differences. Kinda Same rounds
> prices on the pages you visit, so you can ignore what doesn't matter and
> focus on what does.
>
> Two flights at $778 and $802? Both show as $800. A $4.37 widget shows as $4.
> Small prices get small rounding; big prices get bigger rounding. Prices round
> to the nearest round number, so they may go up or down a little.
>
> • Three levels: Gentle, Normal, Aggressive
> • Works with dollars, euros, pounds, yen, rupees, francs, kronor, złoty and
>   more, in local formats
> • Turn it off on any site with one click
> • Optionally see exact prices at checkout
> • Turning it off restores the original prices immediately
>
> Privacy: Kinda Same collects nothing and makes no network requests. It's
> open source: https://github.com/mlissner/kinda-same

## Notes

- The publish scripts were written against each store's API documentation
  as of December 2026, but couldn't be tested before the accounts existed.
  Watch the first automated release. If a store's API has changed, the job
  log shows the store's error response.
- Never change the extension's Firefox ID (`GECKO_ID` in
  `scripts/manifest.ts`). AMO ties the listing to it.
