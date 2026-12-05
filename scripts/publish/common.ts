/**
 * Shared helpers for the store publish scripts.
 *
 * SECURITY: these scripts handle store credentials. They MUST use only Node
 * built-ins (no npm packages), and CI runs them without `npm ci`, so no
 * third-party code ever runs in a process that can see a store secret.
 * See AGENTS.md.
 */
import { readFileSync } from 'node:fs';

/** Read required env vars. If none are set, the store isn't configured: skip. */
export function storeEnv<K extends string>(store: string, names: readonly K[]): Record<K, string> | null {
  const values = Object.fromEntries(names.map((n) => [n, process.env[n] ?? ''])) as Record<K, string>;
  const missing = names.filter((n) => !values[n]);
  if (missing.length === names.length) {
    // GitHub Actions shows this as a yellow warning on the run.
    console.log(`::warning::${store}: no credentials configured, skipping. See docs/STORE-SETUP.md.`);
    return null;
  }
  if (missing.length) throw new Error(`${store}: missing ${missing.join(', ')}. See docs/STORE-SETUP.md.`);
  return values;
}

export function packageVersion(): string {
  return (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
}

export function zipPath(browser: 'chrome' | 'firefox'): string {
  return `dist/kinda-same-${browser}-${packageVersion()}.zip`;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetch and fail loudly with the response body on any non-2xx status. */
export async function request(url: string, init: RequestInit, what: string): Promise<Response> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`${what} failed: HTTP ${res.status} ${await res.text()}`);
  }
  return res;
}

/** Poll `check` every `intervalMs` until it returns a value, up to `timeoutMs`. */
export async function poll<T>(what: string, check: () => Promise<T | undefined>, intervalMs = 5000, timeoutMs = 600_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await check();
    if (result !== undefined) return result;
    await sleep(intervalMs);
  }
  throw new Error(`${what}: timed out after ${timeoutMs / 1000}s`);
}

export const base64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');
