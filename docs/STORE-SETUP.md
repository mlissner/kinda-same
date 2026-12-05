# Store setup (one time)

You only do this once per store. Afterwards, merging a release PR publishes
automatically. Do the stores in any order; each one starts publishing as soon
as its secrets are added.

All secrets go in the GitHub **environment** named `stores`. Don't use
repository secrets: those would be visible to every workflow, not just the
publish jobs.

- **Add a secret:** repo → Settings → Environments → `stores` → Add
  environment secret.
- **Restrict the environment:** under "Deployment branches and tags", choose
  "Selected branches and tags" and add `main`. Release jobs run on `main`;
  other branches can't read the secrets.

Text for the listings (descriptions, permission justifications) is in
[STORE-LISTING.md](STORE-LISTING.md). Use the 128px icon from
`src/icons/icon-128.png`. Screenshots: load the extension and capture a shop
page and the popup.

## Chrome Web Store

**One-time account setup**

1. Register at <https://chrome.google.com/webstore/devconsole> (one-time fee).
   Turn on 2-Step Verification for the Google account.
2. Click **New item** and upload `kinda-same-chrome-X.Y.Z.zip` from the first
   GitHub release.
3. Fill in **Store listing** and **Privacy** using STORE-LISTING.md, then
   submit for review.
4. Note the **item ID** (in the item's URL) and your **publisher ID**
   (Account page).

**API access, using a service account (no tokens that expire)**

1. In <https://console.cloud.google.com>, create a project, for example
   `kinda-same-publish`.
2. Enable the **Chrome Web Store API** (APIs & Services → Library).
3. Create a **service account** (IAM & Admin → Service Accounts). It needs no
   roles.
4. On the service account → Keys → Add key → JSON. A JSON file downloads.
5. In the Chrome Web Store dashboard → Account, add the service account's
   email address as the API service account.
6. Add these `stores` environment secrets:
   - `CWS_SERVICE_ACCOUNT_JSON`: the entire contents of the JSON file.
   - `CWS_PUBLISHER_ID`: your publisher ID.
   - `CWS_EXTENSION_ID`: the item ID.
7. Delete the downloaded JSON file from your computer.

## Firefox Add-ons (AMO)

1. Sign in at <https://addons.mozilla.org/developers/>.
2. **Submit a New Add-on** → On this site → upload
   `kinda-same-firefox-X.Y.Z.zip`.
3. When asked for source code, upload `kinda-same-source-X.Y.Z.zip` from the
   same GitHub release. Build instructions for reviewers: "Node 24;
   `npm ci && npm run build`; output is in `dist/firefox`."
4. Fill in the listing using STORE-LISTING.md.
5. Get API credentials at <https://addons.mozilla.org/developers/addon/api/key/>
   and add these `stores` environment secrets:
   - `AMO_JWT_ISSUER`: the "JWT issuer", like `user:12345:67`.
   - `AMO_JWT_SECRET`: the "JWT secret".

## Edge Add-ons (optional)

> **Recommendation:** consider skipping this store. Edge users can install
> straight from the Chrome Web Store, and Edge's API keys **expire about
> every 72 days**. Renewing them by hand is the only recurring chore in this
> project. If you skip it, the Edge publish step stays skipped and nothing
> breaks.

1. Register at <https://partner.microsoft.com/dashboard/microsoftedge>.
2. Create a new extension, upload `kinda-same-chrome-X.Y.Z.zip`, fill in the
   listing, and submit.
3. Partner Center → Microsoft Edge → **Publish API** → create API
   credentials.
4. Add these `stores` environment secrets:
   - `EDGE_PRODUCT_ID`: the product ID (on the extension's overview page).
   - `EDGE_CLIENT_ID`: the client ID.
   - `EDGE_API_KEY`: the API key.
5. Note when the key expires. Microsoft emails a reminder before it does.
   To renew, create a new key in Publish API and replace `EDGE_API_KEY`.

## Notes

- The publish scripts were written against each store's API documentation
  as of December 2026, but couldn't be tested before the accounts existed.
  Watch the first automated release. If a store's API has changed, the
  job log shows the store's error response.
- Never change the extension's Firefox ID (`GECKO_ID` in
  `scripts/manifest.ts`). AMO ties the listing to it.
