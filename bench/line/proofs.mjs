// Runs the proofs of an application: for each promise of its order, a file that does it on the screens as that person. The gate runs it, and it is also left in the project as checks/prove.mjs.
//   BASE_URL=http://localhost:8080 ADMIN_KEY=... node checks/prove.mjs [NUMBER ...]      without numbers, all
// A proof is checks/promises/NUMBER.mjs:   export default async ({ as, nobody, outside, seen }) => { const page = await as('A name'); ...; await seen(page, 'what was promised'); }
// `as(name)`: a page of a phone where that person has already gone in. `nobody()`: a phone in which nobody has gone in. `outside(address, init)`: a call that in real life comes from another system. `messages(phone)`, `charges()`, `notice({ ... })` and `translation(name)`: the companies outside, if the application was started with `node checks/world.mjs npm start` (world.mjs). `tries(page, method, address, body)`: what the person of that page would try who knows the addresses, for what no button lets them do. `seen(page, text or locator)`: it waits until that is on the screen and takes the picture then, up to four in a proof. A proof that does not use it gives back the page, or up to three, where the result can be seen.
// The picture is of the moment: when it was taken at the end, the proof had already put things back as they were, and 23 of the 33 that were not taken showed something else (E80).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { charges, messages, notice, translation } from './world.mjs';

const PHONE = { width: 390, height: 844 };
export const numbersOf = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => f.match(/^(\d+)\.mjs$/)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b) : []);

// What is on the screen, in pieces that can be read. A list of 600 in one picture was a strip in which nobody read a word.
const PIECE = 1600;
async function picture(page, name) {
  const { tall, at } = await page.evaluate(() => ({ tall: document.documentElement.scrollHeight, at: window.scrollY })), files = [];
  if (tall > PHONE.height) { await page.setViewportSize({ width: PHONE.width, height: Math.min(tall, 6000) }); await page.waitForTimeout(150); }
  const from = tall <= 3 * PIECE ? [0, PIECE, 2 * PIECE].filter((y) => y === 0 || y < tall) : [0, ...(at > PIECE / 2 ? [Math.max(0, at - 400)] : [])];
  for (const y of from) { const file = `${name}${y ? `-from-${y}` : ''}.png`; await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y, width: PHONE.width, height: Math.min(PIECE, tall - y) || PIECE } }); files.push(path.basename(file)); }
  return files;
}
// A person presses, and does not write addresses: the first proofs went by the address to screens that had no way in.
const onFoot = (page) => { page.goto = async () => { throw new Error('a person does not write addresses: get there by pressing what is on the screen, and if there is no way, build it'); }; return page; };

/** `{ n, ok, said, pictures }` for each proof, one after the other on the same database, as a day goes by. */
export async function prove(project, base, { only, out, seconds = 90 } = {}) {
  const dir = path.join(project, 'checks', 'promises'), numbers = only?.length ? only : numbersOf(dir), results = [];
  if (!numbers.length) return results;
  let enter; try { ({ enter } = await import(`${pathToFileURL(path.join(project, 'checks', 'enter.mjs')).href}?${Date.now()}`)); } catch (e) { return numbers.map((n) => ({ n, ok: false, said: `checks/enter.mjs does not load: ${e.message}` })); }
  const { chromium } = createRequire(import.meta.url)('playwright');
  if (out) fs.mkdirSync(out, { recursive: true });
  const lang = await fetch(base).then((r) => r.text()).then((t) => t.match(/<html[^>]*\blang="([\w-]+)"/)?.[1]).catch(() => null), locale = lang === 'es' ? 'es-CO' : lang || 'en-US';
  const browser = await chromium.launch(), inside = new Map();
  try {
    for (const n of numbers) {
      const file = path.join(dir, `${n}.mjs`), open = [], pictures = [], marked = []; let clock;
      const fresh = async (storageState) => { const c = await browser.newContext({ locale, viewport: PHONE, hasTouch: true, storageState }), page = await c.newPage(); page.setDefaultTimeout(12000); open.push(page); return page; };
      const as = async (name) => {
        if (inside.has(name)) { const page = await fresh(inside.get(name)); await page.goto(base); await page.waitForTimeout(600); return onFoot(page); }
        const page = await fresh(); await enter(page, name, base); await page.waitForTimeout(600); inside.set(name, await page.context().storageState()); return onFoot(page);
      };
      const nobody = async () => { const page = await fresh(); await page.goto(base); return onFoot(page); };
      const outside = (address, init) => fetch(new URL(address, base), init);
      const tries = async (page, method, address, body, headers) => { const r = await page.context().request.fetch(new URL(address, base).href, { method, data: body, headers, failOnStatusCode: false }); return { status: r.status(), text: await r.text() }; };
      const seen = async (page, what) => {
        const place = (typeof what === 'string' || what instanceof RegExp ? page.getByText(what) : what).filter({ visible: true }).first();
        await place.waitFor(); if (marked.length >= 4) throw new Error('four pictures are enough for one promise: point only at what was promised');
        await place.evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(250);
        const name = `${n}-seen-${marked.length + 1}.png`; marked.push(name); if (out) { await page.screenshot({ path: path.join(out, name) }); pictures.push(name); }
      };
      const keep = async (pages) => { if (out) for (const [i, p] of pages.slice(0, 3).entries()) { await picture(p, path.join(out, `${n}-${i + 1}`)).then((f) => pictures.push(...f), () => {}); } };
      try {
        if (!fs.existsSync(file)) throw new Error(`there is no checks/promises/${n}.mjs`);
        const { default: run } = await import(`${pathToFileURL(file).href}?${Date.now()}`);
        if (typeof run !== 'function') throw new Error('it does not export a function by default');
        const gives = await Promise.race([run({ as, nobody, outside, tries, seen, base, messages, charges, notice, translation }), new Promise((_, no) => { clock = setTimeout(() => no(new Error(`it did not end in ${seconds} seconds`)), seconds * 1000); })]);
        const pages = [gives].flat().filter((p) => p && typeof p.screenshot === 'function');
        if (!pages.length && !marked.length) throw new Error('it does not say where the result is seen: seen(page, what)');
        if (!marked.length) { await pages.at(-1).waitForTimeout(400); await keep(pages); } results.push({ n, ok: true, said: '', pictures });
      } catch (e) { await keep(open.slice(-1)); results.push({ n, ok: false, said: String(e?.message ?? e).replace(/\u001b\[[\d;]*m/g, '').slice(0, 600), pictures }); }
      clearTimeout(clock); for (const p of open) await p.context().close().catch(() => {});
    }
  } finally { await browser.close(); }
  return results;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Whoever writes a proof has a database in the environment, and the gate has not. Ten things that were done were lost because their proofs used it, and only the gate said so (E84). So here it is not there either.
  delete process.env.DATABASE_URL;
  const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(project, 'look', 'promises');
  const all = await prove(project, process.env.BASE_URL ?? 'http://localhost:8080', { only: process.argv.slice(2).map(Number).filter(Boolean), out });
  for (const r of all) console.log(`${r.n}. ${r.ok ? 'kept' : `NOT KEPT: ${r.said}`}${r.pictures.length ? `  (look/promises/${r.pictures.join(', ')})` : ''}`);
  process.exit(all.every((r) => r.ok) && all.length ? 0 : 1);
}
