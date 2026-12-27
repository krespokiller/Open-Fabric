import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendar, turn } from '../line/pieces/agent/harness.ts';
import { asked, script } from '../line/pieces/agent/models.ts';

const at = new Date('2026-12-28T15:00:00Z'), them = (text) => ({ from: 'person', text, at }), us = (text) => ({ from: 'us', text, at });
function shop() {
  const made = [], links = [];
  return { made, links, tools: [
    { name: 'book', about: '.', input: { type: 'object' }, run: async (i, c) => { if (i.people > 8) return { no: 'eight at most' }; made.push({ ...i, for: c.client }); return { tell: { booked: true }, done: `mesa para ${i.people}` }; } },
    { name: 'link', about: '.', input: { type: 'object' }, again: true, run: async () => { links.push(1); return { tell: 'https://pay.example/1' }; } },
    { name: 'broken', about: '.', input: { type: 'object' }, run: async () => { throw new Error('password=77'); } },
  ] };
}
const book = (people) => ({ calls: [{ name: 'book', input: { people } }] });
const go = (s, model, history, state = {}, more = {}) => turn({ model, context: { client: 'ana' }, who: 'You are Eva.', aim: 'Book tables.', knows: 'The table is $ 90.000.', tools: s.tools, history, state, now: at, timeZone: 'America/Bogota', ...more });

test('it does something with the context of the server, and says it', async () => {
  const s = shop(), r = await go(s, script(book(4), 'Listo, mesa para cuatro.'), [them('para cuatro')]);
  assert.deepEqual(s.made, [{ people: 4, for: 'ana' }]); assert.equal(r.say, 'Listo, mesa para cuatro.'); assert.equal(r.did[0].tool, 'book'); assert.equal(r.state.done[0].text, 'mesa para 4');
});
test('what was done is known in the next turn, and is not done twice', async () => {
  const s = shop(), a = await go(s, script(book(4), 'Listo.'), [them('para cuatro')]), m = script(book(4), 'Ya la tiene.');
  await go(s, m, [them('para cuatro'), us('Listo.'), them('gracias')], a.state);
  assert.equal(s.made.length, 1); assert.ok(m.asked[0].system.includes('mesa para 4')); assert.match(JSON.stringify(m.asked[1]), /alreadyDone/);
});
test('another table is another thing, and a link can be asked for twice', async () => {
  const s = shop(), l = { calls: [{ name: 'link', input: {} }] }; await go(s, script(book(4), book(2), l, l, 'Listo.'), [them('dos mesas')]);
  assert.equal(s.made.length, 2); assert.equal(s.links.length, 2);
});
test('what the business does not allow is told to the agent and is not left as done', async () => {
  const s = shop(), m = script(book(9), 'Son ocho como mucho.'), r = await go(s, m, [them('para nueve')]);
  assert.match(JSON.stringify(m.asked[1]), /eight at most/); assert.deepEqual(s.made, []); assert.equal(r.state.done, undefined);
});
test('a tool that fails does not tell its insides, and one that is not there does nothing', async () => {
  const s = shop(), m = script({ calls: [{ name: 'broken', input: {} }, { name: 'other', input: {} }] }, 'No pude.'), quiet = console.error; console.error = () => {};
  const r = await go(s, m, [them('hola')]); console.error = quiet; assert.ok(!JSON.stringify(m.asked[1]).includes('password')); assert.equal(r.say, 'No pude.'); assert.equal(r.did.length, 0);
});
test('it passes to a person, and is silent until it is given back', async () => {
  const s = shop(), r = await go(s, script({ calls: [{ name: 'pass_to_staff', input: { why: 'they ask for it' } }] }, 'Ya le contestan.'), [them('quiero una persona')]);
  assert.equal(r.say, 'Ya le contestan.'); assert.equal(r.staff, 'they ask for it');
  const m = script(); assert.equal((await go(s, m, [them('hola')], r.state)).say, ''); assert.equal(m.asked.length, 0);
});
test('when it finds no answer a person goes on', async () => {
  const s = shop(), l = { calls: [{ name: 'link', input: {} }] }, r = await go(s, script(l, l), [them('?')], {}, { steps: 2 }); assert.equal(r.say, ''); assert.ok(r.staff); assert.ok(r.state.withStaff);
});
test('it can write first, and what the staff wrote is known as theirs', async () => {
  const s = shop(), m = script('Hola, soy Eva.', 'Claro.'); await go(s, m, []); assert.equal(m.asked[0].parts.at(-1).role, 'person');
  await go(s, m, [them('hola'), { from: 'staff', text: 'le guardo la 14', at }, them('gracias')]); assert.match(m.asked[1].parts[1].text, /a person of the business.*la 14/);
});
test('calls written as text are found in any form', () => {
  const one = { name: 'a', input: { t: 'x } y' } }, fence = '```';
  for (const t of [JSON.stringify({ calls: [one] }), `Voy.\n${fence}json\n${JSON.stringify({ calls: [one] })}\n${fence}`, JSON.stringify(one)]) assert.deepEqual(asked(t), [one]);
  assert.equal(asked(`${JSON.stringify({ calls: [one] })}\n${JSON.stringify({ calls: [one] })}`).length, 2); assert.deepEqual(asked('Son {dos} mesas'), []);
});
test('the days are those of the business', () => { assert.match(calendar(new Date('2026-12-29T03:00:00Z'), 'America/Bogota', 'es-CO', 1), /^2026-12-28 lunes.*\(today\)\n2026-12-29 martes/); });
