// The inspector of the screens. It takes the picture of a page and says what is in the way of who uses it.
//   import { look } from './interface/look.mjs';
//   await look(page, 'clientes');            // page: a Playwright page that is already where you want to look
// It leaves look/<name>.png and prints one line for each thing found. It returns them too: [{ rule, what }].
// A thing that it finds is a question, not an order: if the page is better with it, leave it.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const axes = new Map(), axeOf = (root) => {
  if (!axes.has(root)) { try { axes.set(root, fs.readFileSync(createRequire(path.join(root, 'package.json')).resolve('axe-core/axe.min.js'), 'utf8')); } catch { axes.set(root, null); } }
  return axes.get(root);
};

export async function look(page, name, { out = 'look', quiet = false, root = process.cwd() } = {}) {
  const axe = axeOf(root);
  fs.mkdirSync(out, { recursive: true });
  await page.waitForTimeout(400);
  // The window as tall as the page: otherwise the bar of the bottom comes out in the middle of the picture, over what is there.
  const wide = page.viewportSize(), tall = await page.evaluate(() => document.documentElement.scrollHeight);
  if (wide && tall > wide.height) { await page.setViewportSize({ width: wide.width, height: Math.min(tall, 6000) }); await page.waitForTimeout(150); }
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
  if (wide && tall > wide.height) await page.setViewportSize(wide);
  const found = await page.evaluate(inspect);
  if (!axe) found.push({ rule: 'blind', what: 'axe-core is not installed in the project: nobody has looked at whether it can be used without seeing it' });
  if (axe) {
    await page.evaluate(axe);
    found.push(...await page.evaluate(async () => (await window.axe.run(document, { rules: { 'target-size': { enabled: true }, region: { enabled: false } } })).violations.filter((v) => v.impact !== 'minor').map((v) => ({ rule: 'access', what: `${v.help} (${v.nodes.length}): ${v.nodes[0].html.slice(0, 120)}` }))));
  }
  // Somebody who needs letters twice as large cannot lose anything.
  const size = page.viewportSize();
  if (size) {
    await page.setViewportSize({ width: Math.max(320, Math.round(size.width / 2)), height: size.height }); await page.waitForTimeout(150);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) found.push({ rule: 'zoom', what: 'with letters twice as large the page goes out at the side' });
    await page.setViewportSize(size);
  }
  if (!quiet) console.log(found.length ? found.map((f) => `${name} · ${f.rule} · ${f.what}`).join('\n') : `${name} · nothing found`);
  return found;
}

async function inspect() {
  const found = [], add = (rule, what) => found.push({ rule, what }), cut = (s) => s.trim().replace(/\s+/g, ' ').slice(0, 90);
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('[aria-hidden="true"]'); };
  const main = document.querySelector('main') ?? document.body, all = [...main.querySelectorAll('*')].filter(seen), words = (s) => s.trim().split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  const row = (e) => e.closest('tr, li, [role=listitem], [role=row], [role=option], .of-card');
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();

  // Words
  const loose = all.filter((e) => own(e) && !row(e)), total = loose.reduce((a, e) => a + words(own(e)), 0);
  if (total > 70) add('words', `${total} words outside the lists. Take away the ones that nobody would miss`);
  for (const e of all.filter((x) => own(x) && words(x.innerText) > 18 && /^(P|SPAN|DIV|SMALL|LABEL)$/.test(x.tagName) && ![...x.children].some((c) => /^(P|DIV|UL|TABLE|SECTION)$/.test(c.tagName)))) add('words', `a text of ${words(e.innerText)} words: "${cut(e.innerText)}"`);
  const fields = [...main.querySelectorAll('input, select, textarea')].filter(seen), helped = fields.filter((f) => { const d = (f.getAttribute('aria-describedby') ?? '').split(' ').map((i) => i && document.getElementById(i)).filter(Boolean); return d.some((x) => words(x.innerText) && !/error/i.test(x.id)); });
  if (fields.length > 1 && helped.length > fields.length / 2) add('words', `${helped.length} of ${fields.length} fields have help below. Leave it only where somebody would go wrong without it`);
  const buttons = [...document.querySelectorAll('button, [role=button], a[class*=Button]')].filter(seen);
  for (const b of buttons) { const t = b.innerText.trim(); if (words(t) > 4) add('words', `a button of ${words(t)} words: "${cut(t)}"`); if (/^(ok|okay|aceptar|enviar|submit|s[ií]|confirmar)$/i.test(t)) add('words', `the button "${t}" does not say what will happen`); }
  for (const e of all.filter((x) => own(x))) {
    const t = own(e);
    if (/\b(undefined|NaN|null|\[object)\b/.test(t)) add('raw', `"${cut(t)}"`);
    else if (/[0-9a-f]{8}-[0-9a-f]{4}-|\d{4}-\d\d-\d\dT|\b[a-z]+_[a-z_]+\b|\bseed\b/.test(t)) add('raw', `it is a code for machines: "${cut(t)}"`);
    else if (/(?<![\w-])(19|20)\d\d-(0[1-9]|1[0-2])(-[0-3]\d)?(?![\w-])/.test(t)) add('raw', `a date as a machine keeps it: "${cut(t)}". Write it with the name of the month`);
    else if (/¡|!$/.test(t)) add('words', `it shouts: "${cut(t)}"`);
    if (/inválid|es obligatorio|por favor|lo sentimos|exitosamente|está seguro|ha ocurrido un error|procesad/i.test(t)) add('words', `words of a machine: "${cut(t)}". Say what happened and what to do`);
    if (/\p{Lu}{4,}\s+\p{Lu}{3,}/u.test(t) || (getComputedStyle(e).textTransform === 'uppercase' && words(t))) add('words', `all in capitals: "${cut(t)}"`);
    if (/ · .* · | → ?$|→$/.test(t)) add('words', `signs in place of words: "${cut(t)}"`);
  }

  const said = main.innerText, you = said.match(/\b(escribe|escoge|elige|puedes|tienes|quieres|debes|revisa|tus?)\b/i), sir = said.match(/\b(escriba|escoja|elija|puede usted|revise|ingrese|seleccione|usted)\b/i);
  if (you && sir) add('words', `it says "${you[0]}" and "${sir[0]}": tú or usted, one of them`);

  // What is seen first
  const h1 = [...document.querySelectorAll('h1')].filter(seen); if (h1.length !== 1) add('order', `${h1.length} main titles, and there has to be one`);
  const strong = buttons.filter((b) => main.contains(b) && !row(b) && /filled/.test(b.dataset.variant ?? '')); if (strong.length > 1) add('order', `${strong.length} main buttons at once: ${strong.map((b) => cut(b.innerText)).join(', ')}`);
  const sizes = new Set(all.filter((e) => own(e)).map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)))); if (sizes.size > 6) add('order', `${sizes.size} sizes of letter: ${[...sizes].sort((a, b) => a - b).join(', ')}`);
  for (const e of all.filter((x) => own(x) && parseFloat(getComputedStyle(x).fontSize) < 12)) { add('order', `letters of ${getComputedStyle(e).fontSize}: "${cut(own(e))}"`); break; }

  // Paint that says nothing
  const edge = (e) => { const s = getComputedStyle(e); return ['Top', 'Right', 'Bottom', 'Left'].map((k) => (s[`border${k}Style`] === 'none' ? 0 : parseFloat(s[`border${k}Width`]))); };
  if (all.some((e) => { const [t, r, b, l] = edge(e); return l >= 3 && !t && !r && !b && !e.closest('[class*=Timeline]'); })) add('paint', 'a thick coloured line at the left of something');
  const box = (e) => edge(e).every((w) => w > 0) && e.getBoundingClientRect().height > 60 && !/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.tagName);
  const inBox = all.filter((e) => { if (!box(e)) return false; for (let p = e.parentElement; p && p !== main; p = p.parentElement) if (box(p)) return true; return false; }); if (inBox.length) add('paint', `${inBox.length} boxes inside other boxes. Space and a line separate better`);
  const boxes = all.filter(box); if (boxes.length > 6) add('paint', `${boxes.length} boxes on one page`);
  const rows = new Set(all.filter((e) => row(e)).map(row)), pills = all.filter((e) => row(e) && own(e) && parseFloat(getComputedStyle(e.closest('[class*=Badge-root]') ?? e).borderRadius) > 8 && (e.closest('[class*=Badge-root]') || !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(getComputedStyle(e).backgroundColor)) && !e.closest('button'));
  if (rows.size > 3 && pills.length > rows.size * 0.4) add('paint', `${pills.length} badges in ${rows.size} rows. A badge is for what is out of the ordinary`);

  const cutOff = buttons.filter((b) => [b, ...b.querySelectorAll('*')].some((e) => e.innerText?.trim() && e.scrollWidth > e.clientWidth + 1 && e.clientWidth && /hidden|clip/.test(getComputedStyle(e).overflowX))); if (cutOff.length) add('size', `the words of a button are cut: "${cut(cutOff[0].innerText)}". Shorter words, or a button that grows`);
  const bar = [...document.querySelectorAll('.of-bar span')].filter((e) => own(e) && seen(e)).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { t: own(e), ...r.getBoundingClientRect().toJSON() }; }).sort((a, b) => a.left - b.left);
  for (let i = 1; i < bar.length; i++) if (Math.abs(bar[i].top - bar[i - 1].top) < 8 && bar[i].left - bar[i - 1].right < 3) { add('size', `two names of the bar below run into each other: "${bar[i - 1].t}" and "${bar[i].t}". Give them a short name`); break; }

  // Everything at once
  const lists = all.filter((e) => /^(TABLE|UL|OL)$/.test(e.tagName) || e.getAttribute('role') === 'list').filter((e) => !e.parentElement.closest('table, ul, ol, [role=list]')), tall = document.documentElement.scrollHeight - lists.reduce((a, e) => a + e.getBoundingClientRect().height, 0);
  const asks = fields.filter((f) => !/^(search|hidden|radio|checkbox)$/.test(f.type) && !/busc|search/i.test(`${f.placeholder} ${f.getAttribute('aria-label') ?? ''}`)).length, groups = new Set(fields.filter((f) => /^(radio|checkbox)$/.test(f.type)).map((f) => f.name)).size;
  if (tall > innerHeight * 3) add('size', `the page is ${(tall / innerHeight).toFixed(1)} screens long without counting its lists: each thing that is done goes to a page of its own`);
  if (asks + groups > 8) add('size', `it opens with ${asks + groups} things to fill in. What nobody has asked for yet waits behind its button`);
  const loosely = buttons.filter((b) => main.contains(b) && !row(b) && !b.closest('nav, [role=tablist], [role=radiogroup], [role=dialog], a[href]') && !b.hasAttribute('aria-pressed')); if (loosely.length > 5) add('size', `a wall of ${loosely.length} buttons: ${loosely.slice(0, 4).map((b) => cut(b.innerText)).join(', ')}... The first says what waits today, and the rest are pages that one goes to`);
  const done = buttons.filter((b) => main.contains(b) && /filled/.test(b.dataset.variant ?? '') && (b.disabled || b.dataset.disabled)); if (done.length) add('order', `the main button is grey (${cut(done[0].innerText)}): let them press it and say what is missing`);
  for (const e of all.filter((x) => own(x))) { const n = e.nextElementSibling; if (n && seen(n) && words(own(e)) && n.innerText.trim() === own(e)) { add('raw', `it says twice "${cut(own(e))}"`); break; } }
  for (const l of [...main.querySelectorAll('label')].filter(seen)) if (/AAAA|YYYY|HH:MM/i.test(l.innerText)) add('raw', `a field asks for a date as a machine writes it: "${cut(l.innerText)}"`);

  // What does not fit
  const pen = document.createElement('canvas').getContext('2d');
  for (const f of fields.filter((x) => x.placeholder && !x.value && x.tagName === 'INPUT')) { const s = getComputedStyle(f); pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const room = f.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); if (pen.measureText(f.placeholder).width > room + 2) add('order', `the hint of a field is cut: "${cut(f.placeholder)}"`); }
  for (const e of document.querySelectorAll('.of-bar span')) if (seen(e) && e.getClientRects().length && e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 2) add('order', `"${cut(e.innerText)}" takes two lines in the bar below: give it a short name`);

  // To touch
  if ([...document.querySelectorAll('[role=dialog]')].filter(seen).length > 1) add('touch', 'a window over another window');
  const small = [...document.querySelectorAll('a, button, input, select, [role=button]')].filter(seen).filter((e) => { const r = e.getBoundingClientRect(), least = innerWidth < 600 ? 40 : 24; const inText = e.tagName === 'A' && getComputedStyle(e).display === 'inline'; return !inText && !e.closest('label') && Math.min(r.width, r.height) < least; });
  if (small.length) add('touch', `${small.length} things too small to touch, the first: ${cut(small[0].innerText || small[0].getAttribute('aria-label') || small[0].outerHTML)}`);
  for (const r of rows) { const l = r.querySelector('a[href]'); if (l && !r.matches('a') && !r.closest('nav')) { const b = r.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width * 0.6, b.top + b.height / 2); if (at && r.contains(at) && !at.closest('a')) { add('touch', `only a part of the row can be touched: "${cut(r.innerText)}"`); break; } } }
  if (document.documentElement.scrollWidth > innerWidth + 1) add('touch', `the page is ${document.documentElement.scrollWidth - innerWidth} pixels wider than the screen`);
  const shifts = await new Promise((ok) => { const l = []; try { new PerformanceObserver((x) => l.push(...x.getEntries())).observe({ type: 'layout-shift', buffered: true }); } catch {} setTimeout(() => ok(l), 60); });
  const moved = shifts.reduce((a, e) => a + (e.hadRecentInput ? 0 : e.value), 0); if (moved > 0.1) add('touch', `the page jumps while it loads (${moved.toFixed(2)})`);
  return found;
}
