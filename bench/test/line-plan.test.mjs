// The line reads a plan that a model wrote: a small difference of form cannot stop it. No Docker, no model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const source = fs.readFileSync(new URL('../line/fabric.mjs', import.meta.url), 'utf8');
const good = new Function(`${source.match(/const good = [^\n]*/)[0]} return good;`)();
const one = (name) => [{ name, does: 'x' }];
test('a plan names its parts with letters, figures, hyphens and underscores', () => {
  for (const name of ['prestamos', 'mora_acuerdos', 'agente-whatsapp', 'p2']) assert.ok(good(one(name), 6, ['name', 'does']), name);
});
test('a plan that is not one, or names that leave the folder, are refused', () => {
  for (const plan of [undefined, [], one('../x'), one('a/b'), one(''), [{ name: 'x' }], Array(7).fill(one('x')[0])]) assert.ok(!good(plan, 6, ['name', 'does']));
});
