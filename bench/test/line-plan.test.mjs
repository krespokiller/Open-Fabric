// The line reads a plan that a model wrote: a small difference of form cannot stop it. No Docker, no model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const source = fs.readFileSync(new URL('../line/fabric.mjs', import.meta.url), 'utf8');
const good = new Function(`${source.match(/const good = [^\n]*/)[0]} return good;`)();
const one = (name) => [{ name, does: 'x' }];
test('a plan names its parts with letters, figures, hyphens and underscores', () => {
  for (const name of ['prestamos', 'mora_acuerdos', 'agente-whatsapp', 'p2']) assert.ok(good(one(name), 6, ['name', 'does']), name);
});
test('a plan that is not one, or names that leave the folder, are refused', () => {
  for (const plan of [undefined, [], one('../x'), one('a/b'), one(''), [{ name: 'x' }], Array(7).fill(one('x')[0])]) assert.ok(!good(plan, 6, ['name', 'does']));
});
test('a station that ran out of money or time hands over, and one that failed does not', () => {
  const handsOver = new Function(`return ${source.match(/handsOver = (\(ended\) => [^;]*);/)[1]};`)();
  for (const ended of ['cost_cap', 'timeout']) assert.ok(handsOver(ended), ended);
  for (const ended of ['done', 'no result, code 1: ', undefined]) assert.ok(!handsOver(ended), String(ended));
});
test('the pieces go once into the project, with their packages', () => {
  const give = new Function('fs', 'path', `${source.match(/function givePieces[\s\S]*?\n}\n/)[0]} return givePieces;`)(fs, path), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pieces-'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"dependencies":{"next":"1"}}');
  const from = fileURLToPath(new URL('../line/pieces/interface', import.meta.url));
  give(dir, from); fs.writeFileSync(path.join(dir, 'interface', 'theme.ts'), 'mine'); give(dir, from);
  assert.equal(fs.readFileSync(path.join(dir, 'interface', 'theme.ts'), 'utf8'), 'mine');
  const { dependencies } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  assert.equal(dependencies.next, '1'); assert.ok(dependencies['@mantine/core']);
  fs.rmSync(dir, { recursive: true });
});
