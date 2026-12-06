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
await popup.emulateMedia({ colorScheme: 'light' });

// ---- Store images (docs/images/store/) ----
// Exact sizes both stores accept, saved as JPEG because the Chrome Web Store
// rejects PNGs with an alpha channel. Screenshots: 1280x800. Promo tiles
// (Chrome only): 440x280 small, 1400x560 marquee.
const world = `<!doctype html><meta charset=utf-8><style>
body{margin:0;font:15px/1.4 system-ui,sans-serif;background:#f4f5f7;color:#1c1f24}
.wrap{box-sizing:border-box;width:420px;padding:20px 22px}
h1{font-size:18px;margin:0 0 12px}
.r{display:flex;justify-content:space-between;align-items:baseline;background:#fff;border-radius:10px;padding:10px 14px;margin-bottom:7px;box-shadow:0 1px 2px #0001}
.r span{color:#556} .r b{font-size:18px}
</style><div class=wrap><h1>Saved for later</h1>
<div class=r><span>Hotel, Toronto · 3 nights</span><b>CA$1,187.40</b></div>
<div class=r><span>Fahrrad, Berlin</span><b>1.249,00 €</b></div>
<div class=r><span>Theatre tickets, London</span><b>£68.50</b></div>
<div class=r><span>Rail pass, Tokyo</span><b>¥12,980</b></div>
<div class=r><span>Laptop, Mumbai</span><b>₹1,23,456</b></div>
<div class=r><span>Watch, Zürich</span><b>CHF 1'234.50</b></div>
<div class=r><span>Sofa, Stockholm</span><b>8 495 kr</b></div></div>`;
await ctx.route('https://world.example/**', r => r.fulfill({ contentType: 'text/html', body: world }));
const toggle = async () => {
  await popup.bringToFront();
  await popup.getByRole('switch', { name: 'Round prices' }).click();
  await page.waitForTimeout(300);
  await page.bringToFront();
};
await page.goto('https://world.example/');
await page.waitForTimeout(800);
const worldAfter = await page.locator('.wrap').screenshot();
await toggle();
const worldBefore = await page.locator('.wrap').screenshot();
await toggle();
await page.goto('https://shop.example/flights');
await page.waitForTimeout(800);
await popup.reload();
await popup.getByRole('button', { name: 'Turn off here' }).waitFor();
const popupShot = await popup.locator('main').screenshot();
const afterShot = await page.locator('.wrap').screenshot();

const { readFileSync, mkdirSync } = await import('node:fs');
const uri = buf => `data:image/png;base64,${buf.toString('base64')}`;
const img = name => uri(readFileSync(`${out}/${name}.png`));
const icon = `data:image/svg+xml;base64,${readFileSync(resolve('src/icons/icon.svg')).toString('base64')}`;
const css = `body{margin:0;font-family:system-ui,sans-serif;color:#1c1f24}
.c{box-sizing:border-box;overflow:hidden;position:relative}
.green{background:linear-gradient(135deg,#047857,#059669 60%,#10b981);color:#fff}
.soft{background:#ecfdf5}
h1{margin:0;font-weight:800;letter-spacing:-.02em} p{margin:0}
.shot{border-radius:12px;box-shadow:0 10px 30px #0002;display:block}
.label{font-size:15px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px}`;
const storeOut = `${out}/store`;
mkdirSync(storeOut, { recursive: true });
const canvas = await ctx.newPage();
const render = async (name, w, h, body) => {
  await canvas.setViewportSize({ width: w, height: h });
  await canvas.setContent(`<!doctype html><meta charset=utf-8><style>${css}</style><div class=c style="width:${w}px;height:${h}px">${body}</div>`);
  await canvas.waitForTimeout(200);
  await canvas.screenshot({ path: `${storeOut}/${name}.jpg`, type: 'jpeg', quality: 92, scale: 'css' });
};
const pair = (title, a, b, la, lb, width) => `<div class=soft style="height:100%;padding:44px 0 0;text-align:center;box-sizing:border-box">
  <h1 style="font-size:44px">${title}</h1>
  <div style="display:flex;justify-content:center;gap:36px;margin-top:34px">
    <div><div class=label>${la}</div><img class=shot src="${a}" style="width:${width}px"></div>
    <div><div class=label style="color:#047857">${lb}</div><img class=shot src="${b}" style="width:${width}px"></div>
  </div></div>`;

await render('screenshot-1-flights', 1280, 800, pair('$778 or $802? Call it $800.', img('before'), img('after'), 'Without Kinda Same', 'With Kinda Same', 540));
await render('screenshot-2-currencies', 1280, 800, pair('Euros, pounds, yen, rupees and more', uri(worldBefore), uri(worldAfter), 'Without Kinda Same', 'With Kinda Same', 440));
await render('screenshot-3-popup', 1280, 800, `<div class=soft style="height:100%;display:flex;align-items:center;justify-content:center;gap:56px">
  <img class=shot src="${uri(afterShot)}" style="width:560px">
  <div style="width:520px">
    <h1 style="font-size:44px;line-height:1.1">One switch, three levels</h1>
    <p style="font-size:22px;line-height:1.45;color:#334155;margin:18px 0 26px">Gentle, Normal or Aggressive. Turn it off on any site, and see exact prices at checkout if you like.</p>
    <img class=shot src="${uri(popupShot)}" style="width:300px">
  </div></div>`);
await render('promo-small', 440, 280, `<div class=green style="height:100%;display:flex;flex-direction:column;justify-content:center;padding:0 34px;box-sizing:border-box">
  <div style="display:flex;align-items:center;gap:14px"><img src="${icon}" style="width:56px;height:56px;border-radius:14px;box-shadow:0 0 0 2px #fff6"><h1 style="font-size:40px">Kinda Same</h1></div>
  <p style="font-size:21px;margin-top:20px;opacity:.95">$778 or $802? Call it <b>$800</b>.</p></div>`);
await render('promo-marquee', 1400, 560, `<div class=green style="height:100%;display:flex;align-items:center;gap:70px;padding:0 80px;box-sizing:border-box">
  <div style="flex:1">
    <div style="display:flex;align-items:center;gap:20px"><img src="${icon}" style="width:84px;height:84px;border-radius:20px;box-shadow:0 0 0 3px #fff6"><h1 style="font-size:64px">Kinda Same</h1></div>
    <p style="font-size:30px;line-height:1.35;margin-top:26px;opacity:.95">Rounds prices so small differences disappear while you shop.</p>
  </div>
  <img class=shot src="${uri(afterShot)}" style="width:500px;transform:rotate(-2deg);box-shadow:0 20px 50px #0004"></div>`);
await ctx.close();
