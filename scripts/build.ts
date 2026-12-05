/**
 * Build the extension for every browser.
 *
 *   npm run build
 *
 * Output:
 *   dist/chrome/                       unpacked Chrome/Edge extension
 *   dist/firefox/                      unpacked Firefox extension
 *   dist/kinda-same-chrome-X.Y.Z.zip   upload to Chrome Web Store and Edge
 *   dist/kinda-same-firefox-X.Y.Z.zip  upload to addons.mozilla.org
 *
 * Code is bundled but NOT minified, so store reviewers can read it.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build, type Plugin } from 'esbuild';
import { manifest, type Browser } from './manifest.ts';
import { zipDirectory } from './zip.ts';

const BROWSERS: Browser[] = ['chrome', 'firefox'];
const TARGETS: Record<Browser, string> = { chrome: 'chrome120', firefox: 'firefox140' };

/**
 * Security: Alpine's x-html directive assigns innerHTML. We never use x-html
 * (scripts/policy.ts forbids it), but the code still ships. Rewrite it to
 * assign textContent, so no innerHTML exists anywhere in the extension. The
 * match is exact: if an Alpine update changes this line, the build fails and
 * a human/agent must re-check it (see AGENTS.md).
 */
const ALPINE_XHTML = 'el.innerHTML = value ?? "";';
const neutralizeAlpineXHtml: Plugin = {
  name: 'neutralize-alpine-x-html',
  setup(b) {
    b.onLoad({ filter: /@alpinejs[\\/]csp[\\/]dist[\\/]module\.esm\.js$/ }, (args) => {
      const src = readFileSync(args.path, 'utf8');
      const count = src.split(ALPINE_XHTML).length - 1;
      if (count !== 1) {
        throw new Error(`Expected exactly one "${ALPINE_XHTML}" in ${args.path}, found ${count}. Re-check the x-html patch.`);
      }
      return { contents: src.replace(ALPINE_XHTML, 'el.textContent = value ?? "";'), loader: 'js' };
    });
  },
};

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
    plugins: [neutralizeAlpineXHtml],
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
