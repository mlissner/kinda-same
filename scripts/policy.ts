/**
 * Security policy checks. Run with `npm run policy`; CI runs it on every PR.
 *
 * These encode rules from AGENTS.md as code, so they hold even when nobody
 * reads AGENTS.md. If a check fails, do NOT weaken the check to make it pass
 * without the human maintainer's explicit approval; fix the code instead.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_SENSITIVE_DOMAINS, excludeGlobs, excludeMatches } from '../src/core/sensitive.ts';
import { CONTENT_MATCHES, manifest, PERMISSIONS } from './manifest.ts';

const failures: string[] = [];
const fail = (msg: string) => failures.push(msg);

// 1. Every permission and content-script match is documented in
//    PERMISSIONS.md, and nothing undocumented is requested.
const doc = readFileSync('PERMISSIONS.md', 'utf8');
const documented = new Set([...doc.matchAll(/^### `([^`]+)`/gm)].map((m) => m[1] ?? ""));
const requested = new Set<string>([...PERMISSIONS, ...CONTENT_MATCHES]);
for (const p of requested) {
  if (!documented.has(p)) fail(`"${p}" is requested in scripts/manifest.ts but has no "### \`${p}\`" entry in PERMISSIONS.md.`);
}
for (const p of documented) {
  if (!requested.has(p)) fail(`PERMISSIONS.md documents "${p}", which the manifest does not request. Remove the entry.`);
}

// 2. The manifest only uses keys we have reviewed. New keys can grant powers
//    (host_permissions, externally_connectable, web_accessible_resources...).
const ALLOWED_KEYS = new Set([
  'manifest_version',
  'name',
  'short_name',
  'version',
  'description',
  'homepage_url',
  'icons',
  'action',
  'permissions',
  'content_scripts',
  'content_security_policy',
  'minimum_chrome_version',
  'browser_specific_settings',
]);
for (const browser of ['chrome', 'firefox'] as const) {
  const m = manifest(browser, '0.0.0');
  for (const key of Object.keys(m)) {
    if (!ALLOWED_KEYS.has(key)) fail(`Manifest key "${key}" (${browser}) is not on the reviewed list in scripts/policy.ts. See AGENTS.md.`);
  }
}

// 2b. The content script is excluded from banks, email and enterprise tools
//     (src/core/sensitive.ts), in every browser's manifest, and the list
//     hasn't been emptied. A maintainer decision; see AGENTS.md.
const MIN_SENSITIVE_DOMAINS = 1000;
if (ALL_SENSITIVE_DOMAINS.length < MIN_SENSITIVE_DOMAINS) {
  fail(`src/core/sensitive.ts and src/core/banks.ts list ${ALL_SENSITIVE_DOMAINS.length} sites; expected at least ${MIN_SENSITIVE_DOMAINS}. Removing sites needs the maintainer's approval.`);
}
for (const browser of ['chrome', 'firefox'] as const) {
  const scripts = manifest(browser, '0.0.0').content_scripts as { exclude_matches?: unknown; exclude_globs?: unknown }[];
  for (const cs of scripts) {
    if (JSON.stringify(cs.exclude_matches) !== JSON.stringify(excludeMatches())) {
      fail(`A ${browser} content script doesn't exclude the sites in src/core/sensitive.ts. See AGENTS.md.`);
    }
    if (JSON.stringify(cs.exclude_globs) !== JSON.stringify(excludeGlobs())) {
      fail(`A ${browser} content script doesn't exclude the hostname globs in src/core/sensitive.ts. See AGENTS.md.`);
    }
  }
}

// 3. Source code never uses dangerous APIs.
const FORBIDDEN: [RegExp, string][] = [
  [/\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|setHTML|createContextualFragment/, 'HTML injection API'],
  [/document\.write/, 'document.write'],
  [/\beval\s*\(|new\s+Function\b/, 'dynamic code execution'],
  [/\bimport\s*\(/, 'dynamic import'],
  [/set(Timeout|Interval)\s*\(\s*['"`]/, 'string timer (eval)'],
  [/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection/, 'network access'],
  [/\bcreateElement\s*\(/, 'element creation (the content script only edits text)'],
  [/\.setAttribute\s*\(|\.src\s*=|\.href\s*=/, 'attribute writes'],
  [/\bpostMessage\s*\(/, 'postMessage'],
  [/chrome\.(scripting|tabs\.executeScript|webRequest|cookies|history|downloads)\b/, 'unrequested privileged API'],
  [/localStorage|sessionStorage|indexedDB|document\.cookie/, 'page storage (use chrome.storage)'],
];
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
for (const file of walk('src').filter((f) => f.endsWith('.ts'))) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return; // comments may mention these
      for (const [re, what] of FORBIDDEN) {
        if (re.test(line)) fail(`${file}:${i + 1}: forbidden ${what}: ${line.trim()}`);
      }
    });
}

// 4. The popup HTML loads nothing remote, has no inline script or handlers,
//    and never uses x-html (Alpine's innerHTML directive).
const html = readFileSync('src/popup/popup.html', 'utf8');
if (/\bx-html\b/.test(html)) fail('popup.html uses x-html, which writes innerHTML. Use x-text.');
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) fail('popup.html has an inline <script>. Scripts must be files.');
if (/\son[a-z]+\s*=/i.test(html)) fail('popup.html has an inline on* event handler.');
if (/(src|href)\s*=\s*["']?(https?:)?\/\//i.test(html)) fail('popup.html loads a remote resource.');

// 5. Runtime dependencies are an explicit allowlist. Every one ships to users.
const RUNTIME_DEPS = new Set(['@alpinejs/csp']);
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string> };
for (const [name, range] of Object.entries(pkg.dependencies ?? {})) {
  if (!RUNTIME_DEPS.has(name)) fail(`Runtime dependency "${name}" is not allowlisted in scripts/policy.ts. See AGENTS.md.`);
  if (!/^\d+\.\d+\.\d+$/.test(range)) fail(`Dependency "${name}" must be pinned to an exact version, not "${range}".`);
}

// 6. The shipped bundles (third-party code included) contain no HTML
//    injection or dynamic code execution. Needs `npm run build` first; skipped
//    with a notice if dist/ doesn't exist.
//
//    One known exception: Alpine's x-html directive assigns innerHTML. We ship
//    Alpine unmodified, and the code is unreachable because check 4 forbids
//    x-html in our templates. It's allowed only in popup.js, only once, and
//    only as this exact line, so any other occurrence still fails.
const BUNDLE_FORBIDDEN = /\.innerHTML\s*=|\.outerHTML\s*=|\binsertAdjacentHTML\s*\(|document\.write\s*\(|[^\w.]eval\s*\(|new\s+Function\s*\(/;
let bundles: string[] = [];
try {
  bundles = walk('dist').filter((f) => f.endsWith('.js'));
} catch {
  console.log('Note: dist/ not found; run `npm run build` to also check the shipped bundles.');
}
const KNOWN_VENDOR_LINE = 'el.innerHTML = value ?? "";';
for (const file of bundles) {
  let vendorHits = 0;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (!BUNDLE_FORBIDDEN.test(line)) return;
      if (file.endsWith('popup.js') && line.trim() === KNOWN_VENDOR_LINE && ++vendorHits === 1) return;
      fail(`${file}:${i + 1}: shipped code contains a forbidden API: ${line.trim().slice(0, 100)}`);
    });
}

if (failures.length) {
  console.error(`Policy check failed:\n  - ${failures.join('\n  - ')}`);
  process.exit(1);
}
console.log('Policy check passed.');
