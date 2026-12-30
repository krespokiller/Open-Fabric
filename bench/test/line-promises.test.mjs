import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { heapsOf, leftOf, readAgainst, readPromises, readVerdicts, sentences, takeBack, written } from '../line/promises.mjs';
import { numbersOf, prove } from '../line/proofs.mjs';

const ORDER = `# Order\n\n## 1. Gate\n\n- The porter writes down visits.\n- Can it be cancelled?\n  **Yes, until it begins.**\n\n## What the client has never thought about\n\n- not this\n\n## 2. Votes\n\nOne vote each.\n\n## Before refusing something that is not written here\n\nnor this\n`;

test('the order is cut in sentences, a question goes with its answer, and what is not of the business stays out', () => {
  assert.deepEqual(sentences(ORDER), [
    { line: 1, part: '1. Gate', text: '- The porter writes down visits.' },
    { line: 2, part: '1. Gate', text: '- Can it be cancelled? **Yes, until it begins.**' },
    { line: 3, part: '2. Votes', text: 'One vote each.' }]);
});

test('each sentence has to be answered, and what was not is said', () => {
  const lines = sentences(ORDER), r = readPromises('1 | the porter | writes down a visit | it is on the list\n- 1. | the resident | opens it | sees it\n2 | nothing\n3 | the owner | votes\n9 | x | y | z', lines);
  assert.deepEqual(r.found.map((x) => [x.line, x.who]), [[1, 'the porter'], [1, 'the resident']]); assert.deepEqual(r.missing.map((x) => x.line), [3]);
  assert.deepEqual(heapsOf([1, 2, 3], 2), [[1, 2], [3]]);
  assert.match(written([{ n: 7, line: 1, who: 'the porter', does: 'writes', sees: 'the list', why: 'no list' }], lines), /## 7\n\n\*\*the porter\*\*: writes\n\nThen: the list\n\n> - The porter writes down visits\.\n\n\*\*There was a proof, and it was not taken:\*\* no list/);
});

test('what the rest of the order does not hold is corrected, never taken out, and only with the sentence that says so', () => {
  const r = readAgainst('1 | OK\n2 | FIX | 3 | an owner | votes after another | the last one counts\n3 | OUT | 1\n4 | FIX | 99 | a | b | c\n5 | FIX | 2 | a | b\n6 | no', [1, 2, 3, 4, 5, 6], sentences(ORDER));
  assert.deepEqual([...r], [[1, null], [2, { line: 3, who: 'an owner', does: 'votes after another', sees: 'the last one counts' }]]);
});

test('the verdicts and what is left are read', () => {
  const v = readVerdicts('1 | KEPT\n- 2 | NOT | the figure is of another\n**3** | **KEPT** |\n8 | KEPT', [1, 2, 3]);
  assert.deepEqual([...v], [[1, { kept: true, why: '' }], [2, { kept: false, why: 'the figure is of another' }], [3, { kept: true, why: '' }]]);
  assert.deepEqual([...leftOf('1. proved: nothing\n2. left: it needs a bank\n')], [[2, 'it needs a bank']]);
  const t = takeBack('1. left: not built\n- **2**. left: it needs a bank\n3. proved: nothing\n', [1, 3]); assert.equal(t, '1. came back: not built\n- **2**. left: it needs a bank\n3. proved: nothing\n'); assert.deepEqual([...leftOf(t).keys()], [2]);
});

test('a proof is done on a phone as that person, and one that fails, never ends or is not there says so', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proofs-')), p = path.join(dir, 'checks/promises'); fs.mkdirSync(p, { recursive: true });
  fs.writeFileSync(path.join(dir, 'checks/enter.mjs'), "export const people = ['Ana']; export async function enter(page, name, base) { await page.goto(base); await page.evaluate((n) => localStorage.setItem('me', n), name); await page.reload(); }");
  fs.writeFileSync(path.join(p, '1.mjs'), "export default async ({ as, outside }) => { const page = await as('Ana'); await page.getByRole('button').click(); await page.getByText('Done Ana').waitFor(); if ((await outside('/x')).status !== 200) throw new Error('no'); return page; };");
  fs.writeFileSync(path.join(p, '2.mjs'), "export default async ({ as }) => { const page = await as('Ana'); page.setDefaultTimeout(300); await page.getByText('Never').click(); return page; };");
  fs.writeFileSync(path.join(p, '3.mjs'), 'export default async () => {};'); fs.writeFileSync(path.join(p, '4.mjs'), "export default async ({ as }) => { await as('Ana'); await new Promise(() => {}); };");
  fs.writeFileSync(path.join(p, '6.mjs'), "export default async ({ as, nobody }) => { await nobody(); const page = await as('Ana'); await page.goto('/x'); return page; };");
  fs.writeFileSync(path.join(p, '7.mjs'), "export default async ({ as, seen }) => { const page = await as('Ana'); await page.getByRole('button').click(); await seen(page, 'Done Ana'); await page.evaluate(() => { document.body.textContent = ''; }); };");
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<html lang="es"><button onclick="document.body.append(\'Done \' + localStorage.getItem(\'me\'))">Go</button></html>'); }); await new Promise((go) => { server.listen(0, go); });
  try {
    assert.deepEqual(numbersOf(p), [1, 2, 3, 4, 6, 7]);
    const r = await prove(dir, `http://127.0.0.1:${server.address().port}`, { out: path.join(dir, 'out'), only: [1, 2, 3, 4, 5, 6, 7], seconds: 4 });
    assert.deepEqual(r.map((x) => x.ok), [true, false, false, false, false, false, true]); assert.deepEqual(r[6].pictures, ['7-seen-1.png']); assert.deepEqual(r[0].pictures, ['1-1.png']); assert.ok(fs.existsSync(path.join(dir, 'out/2-1.png')));
    assert.match(r[1].said, /Timeout/); assert.match(r[2].said, /where the result is seen/); assert.match(r[3].said, /did not end/); assert.match(r[4].said, /there is no/); assert.match(r[5].said, /does not write addresses/);
  } finally { server.close(); }
});

test('a reason for leaving a promise is worth something only if somebody says so, and what is left without one says why it comes back', async () => {
  const { readReasons, written } = await import('../line/promises.mjs');
  assert.deepEqual([...readReasons('1 | outside | a model\n**2** | WORK\n4. order', [1, 2, 3, 4])], [[1, 'outside'], [2, 'work'], [3, 'work'], [4, 'order']]);
  assert.match(written([{ n: 7, line: 0, who: 'a', does: 'b', sees: 'c', of: 'd', undone: 'not built' }], []), /left it undone, and what they wrote is not a reason:\*\* not built/);
});
