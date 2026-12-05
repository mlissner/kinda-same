/**
 * Regenerates the README screenshots from the built extension.
 * Usage: see docs/images/README.md. Not part of the build or CI.
 */
import { createHash } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

// playwright-core is deliberately not a project dependency; load it from
// wherever PLAYWRIGHT_DIR points (a folder where it's installed).
const require = createRequire(join(resolve(process.env.PLAYWRIGHT_DIR ?? '.'), 'noop.js'));
const { chromium } = require('playwright-core');
const ext = resolve('dist/chrome');
const out = resolve('docs/images');
const id = [...createHash('sha256').update(ext).digest('hex').slice(0, 32)].map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'kinda-same-')), {
  executablePath: process.env.CHROMIUM,
  headless: true, deviceScaleFactor: 2, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const flight = (time, air, stops, dur, price) => `
  <div class="card"><div><div class="time">${time}</div><div class="meta">${air} · ${stops} · ${dur}</div></div>
  <div class="price"><span class="cur">$</span><span class="whole">${price}</span><sup>00</sup><div class="rt">round trip</div></div></div>`;
const html = `<!doctype html><meta charset=utf-8><style>
body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#f4f5f7;color:#1c1f24}
.wrap{box-sizing:border-box;width:560px;padding:22px 26px}
h1{font-size:19px;margin:0 0 2px} .sub{color:#667;font-size:13px;margin-bottom:14px}
.card{display:flex;justify-content:space-between;align-items:center;background:#fff;border-radius:10px;padding:12px 16px;margin-bottom:8px;box-shadow:0 1px 2px #0001}
.time{font-weight:600} .meta{color:#667;font-size:13px}
.price{text-align:right;font-weight:700;font-size:22px} .price sup{font-size:11px} .cur{font-size:14px;vertical-align:top}
.rt{font-size:11px;font-weight:400;color:#889}
h2{font-size:15px;margin:18px 0 8px}
.row{display:flex;gap:8px} .item{flex:1;background:#fff;border-radius:10px;padding:10px 12px;box-shadow:0 1px 2px #0001;font-size:13px}
.item b{display:block;font-size:17px;margin-top:2px} s{color:#99a;font-size:12px}
</style><div class=wrap>
<h1>San Francisco → New York</h1><div class=sub>Fri, Mar 12 – Sun, Mar 21 · 1 adult · Economy</div>
${flight('7:05 AM – 3:41 PM','Northwind Air','Nonstop','5h 36m','778')}
${flight('9:30 AM – 6:02 PM','Bluejay Airlines','Nonstop','5h 32m','802')}
${flight('6:15 AM – 4:55 PM','Cascade','1 stop','7h 40m','849')}
${flight('11:20 AM – 11:59 PM','Northwind Air','Nonstop','5h 39m','1,340')}
<h2>Packing list</h2><div class=row>
<div class=item>Carry-on suitcase<b>$189.99</b><s>$219.99</s></div>
<div class=item>Travel pillow<b>$24.95</b></div>
<div class=item>Earbuds<b>€47,50</b></div></div></div>`;
await ctx.route('https://shop.example/**', r => r.fulfill({ contentType: 'text/html', body: html }));
const page = await ctx.newPage();
await page.setViewportSize({ width: 600, height: 700 });
await page.goto('https://shop.example/flights');
await page.waitForTimeout(800);
await page.locator('.wrap').screenshot({ path: out + '/after.png' });

const popup = await ctx.newPage();
await popup.setViewportSize({ width: 320, height: 600 });
await popup.goto(`chrome-extension://${id}/popup.html`);
await popup.waitForTimeout(400);
await popup.getByRole('switch', { name: 'Round prices' }).click();
await page.waitForTimeout(300);
await page.bringToFront();
await page.locator('.wrap').screenshot({ path: out + '/before.png' });
await popup.getByRole('switch', { name: 'Round prices' }).click();
await page.bringToFront();
await popup.reload(); // picks up the shop tab as the active site
await popup.waitForTimeout(600);
await popup.getByRole('button', { name: 'Turn off here' }).waitFor();
await popup.locator('main').screenshot({ path: out + '/popup-light.png' });
await popup.emulateMedia({ colorScheme: 'dark' });
await popup.waitForTimeout(200);
await popup.locator('main').screenshot({ path: out + '/popup-dark.png' });
await ctx.close();
