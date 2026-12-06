/**
 * Publish the Chrome zip to the Chrome Web Store (API v2).
 *
 * Auth: keyless. GitHub Actions' OIDC token is exchanged, through Google
 * Workload Identity Federation, for a short-lived access token of a service
 * account that the Chrome Web Store dashboard trusts. There is no key file,
 * so nothing can leak or expire, and Google only accepts tokens from this
 * repository's `stores` environment on main (the provider's attribute
 * condition; see docs/STORE-SETUP.md). The job needs `id-token: write`.
 *
 * Env:
 *   CWS_WORKLOAD_IDENTITY_PROVIDER  projects/NUMBER/locations/global/workloadIdentityPools/POOL/providers/PROVIDER
 *   CWS_SERVICE_ACCOUNT             the service account's email address
 *   CWS_PUBLISHER_ID                from the Developer Dashboard
 *   CWS_EXTENSION_ID                the item's ID
 *   ACTIONS_ID_TOKEN_REQUEST_URL/TOKEN  set by GitHub when the job has id-token: write
 */
import { readFileSync } from 'node:fs';
import { poll, request, storeEnv, zipPath } from './common.ts';

const NAMES = ['CWS_WORKLOAD_IDENTITY_PROVIDER', 'CWS_SERVICE_ACCOUNT', 'CWS_PUBLISHER_ID', 'CWS_EXTENSION_ID'] as const;
type Env = Record<(typeof NAMES)[number], string>;
const env = storeEnv('Chrome Web Store', NAMES);
if (env) await publish(env);

async function accessToken(e: Env): Promise<string> {
  const idUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const idToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!idUrl || !idToken) throw new Error('No GitHub OIDC token: the publish-chrome job needs `permissions: id-token: write`.');

  // 1. GitHub's signed statement of who is running (repo, environment, ref).
  const provider = `//iam.googleapis.com/${e.CWS_WORKLOAD_IDENTITY_PROVIDER}`;
  const oidcUrl = new URL(idUrl);
  oidcUrl.searchParams.set('audience', `https:${provider}`);
  const oidc = await request(oidcUrl.href, { headers: { Authorization: `Bearer ${idToken}` } }, 'GitHub OIDC token');
  const subjectToken = ((await oidc.json()) as { value: string }).value;

  // 2. Google STS checks it against the provider's attribute condition.
  const sts = await request(
    'https://sts.googleapis.com/v1/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audience: provider,
        grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
        requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
        scope: 'https://www.googleapis.com/auth/cloud-platform',
        subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
        subjectToken,
      }),
    },
    'Google STS token exchange',
  );
  const federated = ((await sts.json()) as { access_token: string }).access_token;

  // 3. Act as the service account, with only the Chrome Web Store scope,
  // for ten minutes.
  const sa = await request(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(e.CWS_SERVICE_ACCOUNT)}:generateAccessToken`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${federated}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: ['https://www.googleapis.com/auth/chromewebstore'], lifetime: '600s' }),
    },
    'Service account impersonation',
  );
  return ((await sa.json()) as { accessToken: string }).accessToken;
}

async function publish(e: Env) {
  const token = await accessToken(e);
  const auth = { Authorization: `Bearer ${token}` };
  const item = `publishers/${e.CWS_PUBLISHER_ID}/items/${e.CWS_EXTENSION_ID}`;

  const upload = await request(
    `https://chromewebstore.googleapis.com/upload/v2/${item}:upload`,
    { method: 'POST', headers: { ...auth, 'Content-Type': 'application/zip' }, body: readFileSync(zipPath('chrome')) },
    'Chrome upload',
  );
  let state = ((await upload.json()) as { uploadState?: string }).uploadState;
  console.log(`Chrome upload state: ${state}`);
  // The v2 docs name both IN_PROGRESS and UPLOAD_IN_PROGRESS; accept either.
  if (state === 'UPLOAD_IN_PROGRESS' || state === 'IN_PROGRESS') {
    state = await poll('Chrome upload', async () => {
      const res = await request(`https://chromewebstore.googleapis.com/v2/${item}:fetchStatus`, { headers: auth }, 'Chrome status');
      const s = ((await res.json()) as { lastAsyncUploadState?: string }).lastAsyncUploadState;
      return s && s !== 'IN_PROGRESS' && s !== 'UPLOAD_IN_PROGRESS' ? s : undefined;
    });
  }
  if (state !== 'SUCCEEDED') throw new Error(`Chrome upload ended in state ${state}`);

  const pub = await request(
    `https://chromewebstore.googleapis.com/v2/${item}:publish`,
    { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }) },
    'Chrome publish',
  );
  const result = (await pub.json()) as { state?: string; warningInfo?: unknown };
  console.log(`Chrome publish response: ${JSON.stringify(result)}`);
  if (result.state === 'REJECTED' || result.state === 'CANCELLED') throw new Error(`Chrome submission ${result.state}`);
  console.log('Submitted to the Chrome Web Store. Google reviews it before it goes live.');
}
