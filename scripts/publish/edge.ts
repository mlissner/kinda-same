/**
 * Publish the Chrome zip to Microsoft Edge Add-ons (API v1.1).
 *
 * OPTIONAL: Edge users can also install straight from the Chrome Web Store.
 * Edge API keys expire (about every 72 days) and must be renewed by hand in
 * Partner Center, so this store is the one recurring maintenance chore. If
 * the secrets are absent, this script skips. See docs/STORE-SETUP.md.
 *
 * Env:
 *   EDGE_PRODUCT_ID  the product ID from Partner Center
 *   EDGE_CLIENT_ID   from Partner Center > Publish API
 *   EDGE_API_KEY     from Partner Center > Publish API
 */
import { readFileSync } from 'node:fs';
import { poll, request, storeEnv, zipPath } from './common.ts';

const API = 'https://api.addons.microsoftedge.microsoft.com/v1';

const env = storeEnv('Edge Add-ons', ['EDGE_PRODUCT_ID', 'EDGE_CLIENT_ID', 'EDGE_API_KEY'] as const);
if (env) await publish(env);

async function publish(e: Record<'EDGE_PRODUCT_ID' | 'EDGE_CLIENT_ID', string> & { EDGE_API_KEY: string }) {
  const auth = { Authorization: `ApiKey ${e.EDGE_API_KEY}`, 'X-ClientID': e.EDGE_CLIENT_ID };
  const product = `${API}/products/${e.EDGE_PRODUCT_ID}`;

  const waitFor = (what: string, url: string) =>
    poll(what, async () => {
      const res = await request(url, { headers: auth }, `${what} status`);
      const body = (await res.json()) as { status: string; message?: string; errors?: unknown };
      if (body.status === 'InProgress') return undefined;
      if (body.status !== 'Succeeded') throw new Error(`${what} ${body.status}: ${body.message ?? ''} ${JSON.stringify(body.errors ?? '')}`);
      return body;
    });

  const up = await request(
    `${product}/submissions/draft/package`,
    { method: 'POST', headers: { ...auth, 'Content-Type': 'application/zip' }, body: readFileSync(zipPath('chrome')) },
    'Edge upload',
  );
  const upOp = up.headers.get('Location');
  if (!upOp) throw new Error('Edge upload: no operation ID in Location header');
  await waitFor('Edge upload', `${product}/submissions/draft/package/operations/${upOp}`);

  const pub = await request(
    `${product}/submissions`,
    { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ notes: 'Automated release from GitHub Actions.' }) },
    'Edge publish',
  );
  const pubOp = pub.headers.get('Location');
  if (!pubOp) throw new Error('Edge publish: no operation ID in Location header');
  await waitFor('Edge publish', `${product}/submissions/operations/${pubOp}`);
  console.log('Submitted to Edge Add-ons. Microsoft reviews it before it goes live.');
}
