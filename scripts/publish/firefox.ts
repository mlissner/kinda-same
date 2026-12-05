/**
 * Publish the Firefox zip to addons.mozilla.org (AMO API v5), listed channel,
 * with a source-code zip attached (AMO requires source for bundled code).
 *
 * Env:
 *   AMO_JWT_ISSUER  "user:12345:67" from AMO's API key page
 *   AMO_JWT_SECRET  the matching secret
 *   SOURCE_ZIP      path to the source archive (CI makes it with git archive)
 */
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { GECKO_ID } from '../manifest.ts';
import { base64url, poll, request, storeEnv, zipPath } from './common.ts';

const API = 'https://addons.mozilla.org/api/v5';

const env = storeEnv('Firefox Add-ons', ['AMO_JWT_ISSUER', 'AMO_JWT_SECRET'] as const);
if (env) await publish(env);

/** AMO wants a fresh JWT (HS256, max 5 minutes) per request. */
function jwt(issuer: string, secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = base64url(JSON.stringify({ iss: issuer, jti: randomUUID(), iat: now, exp: now + 240 }));
  const sig = createHmac('sha256', secret).update(`${header}.${claims}`).digest('base64url');
  return `${header}.${claims}.${sig}`;
}

async function publish(e: Record<'AMO_JWT_ISSUER' | 'AMO_JWT_SECRET', string>) {
  const auth = () => ({ Authorization: `JWT ${jwt(e.AMO_JWT_ISSUER, e.AMO_JWT_SECRET)}` });
  const file = zipPath('firefox');

  const form = new FormData();
  form.append('upload', new Blob([readFileSync(file)], { type: 'application/zip' }), file.split('/').pop());
  form.append('channel', 'listed');
  const up = await request(`${API}/addons/upload/`, { method: 'POST', headers: auth(), body: form }, 'AMO upload');
  const { uuid } = (await up.json()) as { uuid: string };
  console.log(`AMO upload ${uuid}; waiting for validation...`);

  const result = await poll('AMO validation', async () => {
    const res = await request(`${API}/addons/upload/${uuid}/`, { headers: auth() }, 'AMO upload status');
    const body = (await res.json()) as { processed: boolean; valid: boolean; validation?: unknown };
    return body.processed ? body : undefined;
  });
  if (!result.valid) throw new Error(`AMO validation failed: ${JSON.stringify(result.validation)}`);

  const version = new FormData();
  version.append('upload', uuid);
  const source = process.env.SOURCE_ZIP;
  if (source) {
    version.append('source', new Blob([readFileSync(source)], { type: 'application/zip' }), 'source.zip');
  } else {
    console.log('::warning::SOURCE_ZIP not set; AMO reviewers will ask for source code.');
  }
  const created = await request(
    `${API}/addons/addon/${encodeURIComponent(GECKO_ID)}/versions/`,
    { method: 'POST', headers: auth(), body: version },
    'AMO create version',
  );
  const v = (await created.json()) as { version: string };
  console.log(`Submitted version ${v.version} to AMO. Mozilla may review it before it goes live.`);
}
