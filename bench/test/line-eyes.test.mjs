// The eyes of the gate see each defect that was put there on purpose, and say nothing of a plain page. They need Playwright and axe-core: AXE_ROOT is a folder with axe-core in its node_modules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { eyes, gather } from '../line/eyes.mjs';

let can = !!process.env.AXE_ROOT; try { createRequire(import.meta.url)('playwright'); } catch { can = false; }
const page = (body) => `<!doctype html><html lang="es"><head><title>Prueba</title><meta name="viewport" content="width=device-width"></head><body><main>${body}</main></body></html>`;
const PAGES = {
  '/good': page('<h1>Pagos</h1><p>Hoy no hay pagos.</p><p><a href="/good/1">Ana</a></p>'), '/good/1': page('<h1>Ana</h1><p>Debe $ 80.000</p>'),
  '/bad': page(`<h1>Todo</h1><p>pending_review</p><p style="color:#ddd;background:#fff">No se lee</p><input><div style="height:4000px"></div>${Array.from({ length: 9 }, (_, i) => `<label>Dato ${i}<input name="d${i}"></label>`).join('')}<a href="/bad/lost">Otra</a><a href="/bad/wide">Ancha</a><script>throw new Error('boom')</script>`),
  '/wall': page(`<h1>Todo</h1>${Array.from({ length: 7 }, (_, i) => `<button type="button" onclick="document.querySelector('p').textContent='pending_review '.repeat(9)">Abrir ${i}</button>`).join('')}<p>Nada</p>`),
  '/menu': page(`<h1>Todo</h1><div role="group" aria-label="Estado">${Array.from({ length: 7 }, (_, i) => `<button type="button" style="padding:14px" aria-pressed="${i === 0}">Estado ${i}</button>`).join('')}</div>${Array.from({ length: 7 }, (_, i) => `<p><a class="Button" href="/good/1">Pagina ${i}</a></p>`).join('')}`),
  '/cut': page('<h1>Uno</h1><button type="button" style="width:90px;overflow:hidden;white-space:nowrap">Registrar visita o paquete</button><div class="of-bar" style="display:flex"><span>Registros</span><span>Preautorizadas</span></div>'),
  '/bad/wide': page('<h1>Ancha</h1><div style="width:3000px">x</div>'),
};
const look = async (who, root) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eyes-')); fs.mkdirSync(path.join(dir, 'checks')); fs.writeFileSync(path.join(dir, 'package.json'), '{}'); if (root) fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'));
  if (who) fs.writeFileSync(path.join(dir, 'checks', 'enter.mjs'), `export const people = ['${who}']; export const enter = (page, name, base) => page.goto(base + '/' + name);`);
  const server = http.createServer((q, s) => { const p = PAGES[q.url]; s.writeHead(p ? 200 : q.url === '/bad/lost' ? 500 : 404, { 'content-type': 'text/html' }); s.end(p ?? page('<h1>No</h1>')); }); await new Promise((go) => { server.listen(0, '127.0.0.1', go); });
  try { return await eyes(dir, `http://127.0.0.1:${server.address().port}`, { out: dir }); } finally { server.closeAllConnections(); server.close(); }
};

test('without a way to go in, nobody has looked, and that stops it', async () => { assert.match((await look(null))[0].step, /Nobody can look/); });
test('a way in that does not load closes the gate, and does not end whoever asked', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eyes-')); fs.mkdirSync(path.join(dir, 'checks')); fs.writeFileSync(path.join(dir, 'checks', 'enter.mjs'), "import x from 'a-package-nobody-installed'; export const people = ['ana']; export const enter = () => x;");
  const [fail] = await eyes(dir, 'http://127.0.0.1:9', { out: dir }); assert.match(fail.step, /Nobody can look/); assert.match(fail.said, /a-package-nobody-installed/);
});
test('the same thing on several pages is one line, and taste does not stop anybody', () => {
  assert.deepEqual(gather([{ rule: 'raw', what: 'x', where: 'a' }, { rule: 'raw', what: 'x', where: 'b' }, { rule: 'words', what: 'y', where: 'a' }]), ['- raw: x · in a, b']);
});
test('a plain page passes', { skip: !can }, async () => { assert.deepEqual(await look('good', process.env.AXE_ROOT), []); });
test('each defect is seen', { skip: !can }, async () => {
  const [{ said }] = await look('bad', process.env.AXE_ROOT);
  for (const what of [/broken: the page fails: boom/, /broken: GET \/bad\/lost answers 500/, /raw: .*pending_review/, /size: the page is/, /size: it opens with/, /access: .*contrast/i, /access: .*label/i, /wide: /]) assert.match(said, what);
});
test('what a button opens is looked at too, and a wall of buttons is not a page', { skip: !can }, async () => {
  const [{ said }] = await look('wall', process.env.AXE_ROOT); assert.match(said, /a wall of 7 buttons/); assert.match(said, /pending_review.*> Abrir 0/);
});
test('filters of a list and links to pages are not a wall of buttons', { skip: !can }, async () => { assert.deepEqual(await look('menu', process.env.AXE_ROOT), []); });
test('words that are cut and names that run into each other are seen', { skip: !can }, async () => {
  const [{ said }] = await look('cut', process.env.AXE_ROOT); assert.match(said, /words of a button are cut: "Registrar visita/); assert.match(said, /"Registros" and "Preautorizadas"/);
});
test('without axe-core it says that it is blind, and does not pass in silence', { skip: !can }, async () => { assert.match((await look('good'))[0].said, /blind: /); });
