// Runs the proofs of an application: for each promise of its order, a file that does it on the screens as that person. The gate runs it, and it is also left in the project as checks/prove.mjs.
//   BASE_URL=http://localhost:8080 ADMIN_KEY=... node checks/prove.mjs [NUMBER ...]      without numbers, all
// A proof is checks/promises/NUMBER.mjs:   export default async ({ as, nobody, outside }) => { const page = await as('A name'); ...; return page; }
// `as(name)`: a page of a phone where that person has already gone in. `nobody()`: a phone in which nobody has gone in. `outside(address, init)`: a call that in real life comes from another system. It gives back the page, or up to three, where the result can be seen.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PHONE = { width: 390, height: 844 };
export const numbersOf = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => f.match(/^(\d+)\.mjs$/)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b) : []);

async function picture(page, file) {
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  if (tall > PHONE.height) { await page.setViewportSize({ width: PHONE.width, height: Math.min(tall, 6000) }); await page.waitForTimeout(150); }
  await page.screenshot({ path: file, fullPage: true });
}

/** `{ n, ok, said, pictures }` for each proof, one after the other on the same database, as a day goes by. */
export async function prove(project, base, { only, out, seconds = 90 } = {}) {
  const dir = path.join(project, 'checks', 'promises'), numbers = only?.length ? only : numbersOf(dir), results = [];
  if (!numbers.length) return results;
  const { chromium } = createRequire(import.meta.url)('playwright'), { enter } = await import(`${pathToFileURL(path.join(project, 'checks', 'enter.mjs')).href}?${Date.now()}`);
  if (out) fs.mkdirSync(out, { recursive: true });
  const lang = await fetch(base).then((r) => r.text()).then((t) => t.match(/<html[^>]*\blang="([\w-]+)"/)?.[1]).catch(() => null), locale = lang === 'es' ? 'es-CO' : lang || 'en-US';
  const browser = await chromium.launch(), inside = new Map();
  try {
    for (const n of numbers) {
      const file = path.join(dir, `${n}.mjs`), open = [], pictures = []; let clock;
      const fresh = async (storageState) => { const c = await browser.newContext({ locale, viewport: PHONE, hasTouch: true, storageState }), page = await c.newPage(); page.setDefaultTimeout(12000); open.push(page); return page; };
      const as = async (name) => {
        if (inside.has(name)) { const page = await fresh(inside.get(name)); await page.goto(base); await page.waitForTimeout(600); return page; }
        const page = await fresh(); await enter(page, name, base); await page.waitForTimeout(600); inside.set(name, await page.context().storageState()); return page;
      };
      const nobody = async () => { const page = await fresh(); await page.goto(base); return page; };
      const outside = (address, init) => fetch(new URL(address, base), init);
      const keep = async (pages) => { if (out) for (const p of pages.slice(0, 3)) { const f = `${n}-${pictures.length + 1}.png`; await picture(p, path.join(out, f)).then(() => pictures.push(f), () => {}); } };
      try {
        if (!fs.existsSync(file)) throw new Error(`there is no checks/promises/${n}.mjs`);
        const { default: run } = await import(`${pathToFileURL(file).href}?${Date.now()}`);
        if (typeof run !== 'function') throw new Error('it does not export a function by default');
        const gives = await Promise.race([run({ as, nobody, outside, base }), new Promise((_, no) => { clock = setTimeout(() => no(new Error(`it did not end in ${seconds} seconds`)), seconds * 1000); })]);
        const pages = [gives].flat().filter((p) => p && typeof p.screenshot === 'function');
        if (!pages.length) throw new Error('it does not give back the page where the result is seen');
        await pages.at(-1).waitForTimeout(400); await keep(pages); results.push({ n, ok: true, said: '', pictures });
      } catch (e) { await keep(open.slice(-1)); results.push({ n, ok: false, said: String(e?.message ?? e).replace(/\u001b\[[\d;]*m/g, '').slice(0, 600), pictures }); }
      clearTimeout(clock); for (const p of open) await p.context().close().catch(() => {});
    }
  } finally { await browser.close(); }
  return results;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(project, 'look', 'promises');
  const all = await prove(project, process.env.BASE_URL ?? 'http://localhost:8080', { only: process.argv.slice(2).map(Number).filter(Boolean), out });
  for (const r of all) console.log(`${r.n}. ${r.ok ? 'kept' : `NOT KEPT: ${r.said}`}${r.pictures.length ? `  (look/promises/${r.pictures.join(', ')})` : ''}`);
  process.exit(all.every((r) => r.ok) && all.length ? 0 : 1);
}
