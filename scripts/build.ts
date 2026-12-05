/**
 * Build the extension for every browser.
 *
 *   npm run build
 *
 * Output:
 *   dist/chrome/                       unpacked Chrome extension
 *   dist/firefox/                      unpacked Firefox extension
 *   dist/kinda-same-chrome-X.Y.Z.zip   upload to the Chrome Web Store
 *   dist/kinda-same-firefox-X.Y.Z.zip  upload to addons.mozilla.org
 *
 * Code is bundled but NOT minified, so store reviewers can read it.
 * Third-party code is bundled exactly as published; we never patch it.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { manifest, type Browser } from './manifest.ts';
import { zipDirectory } from './zip.ts';

const BROWSERS: Browser[] = ['chrome', 'firefox'];
const TARGETS: Record<Browser, string> = { chrome: 'chrome120', firefox: 'firefox140' };

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

rmSync('dist', { recursive: true, force: true });

// Tailwind once; the CSS is identical for every browser.
mkdirSync('dist/.tmp', { recursive: true });
execFileSync(
  process.execPath,
  ['node_modules/@tailwindcss/cli/dist/index.mjs', '-i', 'src/popup/popup.css', '-o', 'dist/.tmp/popup.css', '--minify'],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);

for (const browser of BROWSERS) {
  const out = `dist/${browser}`;
  mkdirSync(out, { recursive: true });

  await build({
    entryPoints: { content: 'src/content/index.ts', popup: 'src/popup/popup.ts' },
    outdir: out,
    bundle: true,
    format: 'iife',
    target: TARGETS[browser],
    minify: false,
    sourcemap: false,
    legalComments: 'inline',
    charset: 'utf8',
    logLevel: 'warning',
  });

  cpSync('src/popup/popup.html', `${out}/popup.html`);
  cpSync('dist/.tmp/popup.css', `${out}/popup.css`);
  mkdirSync(`${out}/icons`);
  for (const size of [16, 32, 48, 128]) cpSync(`src/icons/icon-${size}.png`, `${out}/icons/icon-${size}.png`);
  writeFileSync(`${out}/manifest.json`, `${JSON.stringify(manifest(browser, version), null, 2)}\n`);

  zipDirectory(out, `dist/kinda-same-${browser}-${version}.zip`);
  console.log(`built dist/kinda-same-${browser}-${version}.zip`);
}

rmSync('dist/.tmp', { recursive: true, force: true });
