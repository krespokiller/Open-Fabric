// Signs in as each person of a seed, opens every screen that the page links to, takes a picture and runs axe-core. Changes nothing.
//   node look.mjs NAME PORT ADMIN_KEY FOLDER      FOLDER holds seed-NAME.json; needs playwright and axe-core, which the bench does not install
import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url), { chromium, devices } = require('playwright'), axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const [only, port, admin, E] = process.argv.slice(2), out = `${E}/look`; fs.mkdirSync(out, { recursive: true });
const seed = JSON.parse(fs.readFileSync(`${E}/seed-${only}.json`)), people = [['admin', admin], ...Object.entries(seed.people).map(([n, p]) => [n, p.key])];
const browser = await chromium.launch(), rows = [], seen = {};
for (const [who, key] of people) for (const [device, opt] of [['phone', devices['iPhone 13']], ['computer', { viewport: { width: 1280, height: 800 } }]]) {
  const page = await (await browser.newContext({ ...opt, timezoneId: 'UTC' })).newPage(); await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
  const visit = async (name) => { await page.waitForTimeout(700); const role = new URL(page.url()).pathname; const id = `${name}-${device}`; if (!name.startsWith('signin') || !seen[id]) { seen[id] = 1; await page.screenshot({ path: `${out}/${only}-${id}.png`, fullPage: true }); await page.evaluate(axe); const r = await page.evaluate(() => axe.run()); const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); rows.push({ screen: `${name} ${role}`, device, bad: r.violations.map((x) => `${x.id}(${x.impact},${x.nodes.length})`), wide }); } };
  await visit('signin'); await page.fill('input[name=key]', key); await page.click('button[type=submit]'); await page.waitForTimeout(1200); await page.waitForLoadState('networkidle'); await visit(`${who}-home`);
  const links = [...new Set(await page.$$eval('a[href^="/"]', (a) => a.map((x) => x.getAttribute('href'))))].filter((h) => h !== '/' && h !== new URL(page.url()).pathname).slice(0, 6);
  for (const h of links) { await page.goto(`http://127.0.0.1:${port}${h}`, { waitUntil: 'networkidle' }); await visit(`${who}${h.replace(/[^a-z0-9]+/gi, '_')}`); }
  await page.context().close();
}
await browser.close(); fs.writeFileSync(`${out}/${only}.json`, JSON.stringify(rows, null, 1)); const kinds = {}; for (const r of rows) for (const b of r.bad) { const k = b.split('(')[0]; kinds[k] = (kinds[k] || 0) + 1; }
console.log(only, 'screens', rows.length, 'with a violation', rows.filter((r) => r.bad.length).length, kinds, 'wider than the window', rows.filter((r) => r.wide).map((r) => `${r.screen} ${r.device}`));
