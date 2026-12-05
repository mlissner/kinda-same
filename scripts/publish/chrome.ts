/**
 * Publish the Chrome zip to the Chrome Web Store (API v2).
 *
 * Auth: a Google Cloud service account (no refresh tokens, nothing that
 * expires on a schedule). Setup: docs/STORE-SETUP.md.
 *
 * Env:
 *   CWS_SERVICE_ACCOUNT_JSON  the service account's JSON key, verbatim
 *   CWS_PUBLISHER_ID          from the Developer Dashboard account page
 *   CWS_EXTENSION_ID          the item's ID
 */
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { base64url, poll, request, storeEnv, zipPath } from './common.ts';

const env = storeEnv('Chrome Web Store', ['CWS_SERVICE_ACCOUNT_JSON', 'CWS_PUBLISHER_ID', 'CWS_EXTENSION_ID'] as const);
if (env) await publish(env);

async function accessToken(keyJson: string): Promise<string> {
  const key = JSON.parse(keyJson) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: key.client_email,
      scope: 'https://www.googleapis.com/auth/chromewebstore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 600,
    }),
  );
  const signature = createSign('RSA-SHA256').update(`${header}.${claims}`).sign(key.private_key, 'base64url');
  const res = await request(
    'https://oauth2.googleapis.com/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${header}.${claims}.${signature}`,
      }),
    },
    'Google token exchange',
  );
  return ((await res.json()) as { access_token: string }).access_token;
}

async function publish(e: Record<'CWS_SERVICE_ACCOUNT_JSON' | 'CWS_PUBLISHER_ID' | 'CWS_EXTENSION_ID', string>) {
  const token = await accessToken(e.CWS_SERVICE_ACCOUNT_JSON);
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
