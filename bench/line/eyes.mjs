// The eyes of the gate: it goes in as each person, on a phone and on a computer, opens every page that they can reach by links, presses what opens something, and says what nobody would show to a client.
// The project says how one goes in: checks/enter.mjs exports `people` (names) and `enter(page, name, base)`, which leaves the page where that person begins.
//   const fails = await eyes(project, base, { out })      [{ step, command, said }], and the pictures in OUT
// It only stops what is wrong for anybody: a page that breaks, that goes out at the side, that shows codes, that nobody can use without seeing, or that puts everything at once. Taste is not its business.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { look } from './pieces/interface/look.mjs'; // the one of the line and not the one of the project, which who is looked at can change

export const STOPS = new Set(['raw', 'size', 'access', 'wide', 'broken', 'blind']);
/** What was found, one line for each thing, with the pages where it is. */
export const gather = (found) => {
  const all = new Map(); for (const f of found.filter((x) => STOPS.has(x.rule))) { const k = `${f.rule}: ${f.what}`; all.set(k, [...(all.get(k) ?? []), f.where]); }
  return [...all].map(([k, w]) => `- ${k} · in ${[...new Set(w)].slice(0, 4).join(', ')}${new Set(w).size > 4 ? ` and ${new Set(w).size - 4} more` : ''}`);
};

export async function eyes(project, base, { out, most = 14 } = {}) {
  const file = path.join(project, 'checks', 'enter.mjs'), command = 'checks/enter.mjs', found = [], looked = [];
  if (!fs.existsSync(file)) return [{ step: 'Nobody can look at the screens', command, said: 'There is no checks/enter.mjs that exports `people` (a list of names) and `enter(page, name, base)`' }];
  // A file that does not load closes the gate. Until 2027-01-02 it ended the conductor: a project named a package in its package.json that a later session did not install, and six heaps of nine were built (E97).
  let people, enter; try { ({ people, enter } = await import(`${pathToFileURL(file).href}?${Date.now()}`)); } catch (e) { return [{ step: 'Nobody can look at the screens', command, said: `checks/enter.mjs does not load on what \`npm install\` leaves from package.json:\n\n${e.message}` }]; }
  const { chromium } = createRequire(import.meta.url)('playwright');
  if (!Array.isArray(people) || !people.length || typeof enter !== 'function') return [{ step: 'Nobody can look at the screens', command, said: 'It has to export `people`, a list of names, and `enter(page, name, base)`' }];
  const browser = await chromium.launch(), fails = [];
  // In the language of the page: otherwise the fields of dates and files speak English, and who looks believes that it is a fault of the application.
  const lang = await fetch(base).then((r) => r.text()).then((t) => t.match(/<html[^>]*\blang="([\w-]+)"/)?.[1]).catch(() => null), locale = lang === 'es' ? 'es-CO' : lang || 'en-US';
  try {
    // The people go in at the same time; the phone and the computer of one person, one after the other, because a second code can cancel the first.
    await Promise.all(people.map(async (who) => { for (const [device, viewport] of [['phone', { width: 390, height: 844 }], ['computer', { width: 1280, height: 800 }]]) {
      const page = await (await browser.newContext({ locale, viewport, hasTouch: device === 'phone' })).newPage(); let where = `${who} ${device} /`; page.setDefaultTimeout(15000);
      page.on('pageerror', (e) => found.push({ rule: 'broken', what: `the page fails: ${e.message.slice(0, 160)}`, where }));
      page.on('response', (r) => { if (r.status() >= 500) found.push({ rule: 'broken', what: `${r.request().method()} ${new URL(r.url()).pathname} answers ${r.status()}`, where }); });
      try { await enter(page, who, base); } catch (e) { fails.push({ step: `${who} cannot go in, on a ${device}`, command, said: e.message }); await page.context().close(); continue; }
      await page.waitForTimeout(1200);
      const seen = new Set(), next = [new URL(page.url()).pathname];
      // One page of each kind: /clients/1 and /clients/2 are the same screen.
      const kind = (p) => p.replace(/\/[^/]*\d[^/]*/g, '/#');
      while (next.length && seen.size < most) {
        const p = next.shift(); if (seen.has(kind(p))) continue; seen.add(kind(p)); where = `${who} ${device} ${p}`;
        // A link that hands over a file is not a page: the browser says that a download begins, and there is nothing to look at (E92: the conductor fell on an export).
        if (new URL(page.url()).pathname !== p) { try { await page.goto(base + p); } catch (e) { if (/Download is starting/.test(e.message)) continue; throw e; } await page.waitForTimeout(1200); }
        for (const f of await look(page, `${who}-${device}${p.replace(/[^a-z0-9]+/gi, '-')}`.replace(/[^\p{L}\p{N}-]+/gu, '-'), { out, quiet: true, root: project })) found.push({ ...f, rule: f.rule === 'touch' && /wider than/.test(f.what) ? 'wide' : f.rule, where });
        looked.push(where);
        // What a button opens has no link, and nobody would look at it: each one that is not of a row and does not send anything is pressed.
        const opens = page.locator('main button:visible:not([type=submit]):not([disabled]):not([data-variant=filled])'), many = Math.min(await opens.count(), 12), here = page.url();
        for (let i = 0; i < many; i++) {
          const b = opens.nth(i); if (!await b.count() || await b.evaluate((e) => !!e.closest('tr, li, [role=listitem], [role=row], [role=tablist], nav'))) continue;
          const says = (await b.innerText()).trim().slice(0, 30), before = await page.evaluate(() => document.body.innerText.length); where = `${who} ${device} ${p} > ${says}`;
          await b.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(700);
          if (page.url() !== here) next.push(new URL(page.url()).pathname);
          else if (Math.abs(await page.evaluate(() => document.body.innerText.length) - before) > 40) { for (const f of await look(page, `${who}-${device}${p}-${says}`.replace(/[^\p{L}\p{N}-]+/gu, '-'), { out, quiet: true, root: project })) found.push({ ...f, rule: f.rule === 'touch' && /wider than/.test(f.what) ? 'wide' : f.rule, where }); looked.push(where); }
          await page.goto(here); await page.waitForTimeout(700);
        }
        next.push(...await page.$$eval('a[href^="/"]', (a) => a.map((x) => new URL(x.href).pathname)));
      }
      await page.context().close();
    } }));
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(out, 'found.json'), JSON.stringify({ looked, found }, null, 1));
  const lines = gather(found); if (lines.length) fails.push({ step: 'What nobody would show to a client', command: 'each page, as each person, on a phone and on a computer', said: lines.slice(0, 40).join('\n'), whole: true });
  return fails;
}
