import assert from 'node:assert/strict';
import { test } from 'node:test';
import { figures, turn } from '../line/pieces/agent/harness.ts';
import { asked, script } from '../line/pieces/agent/models.ts';

const at = new Date('2026-12-28T15:00:00Z'), them = (text) => ({ from: 'person', text, at }), us = (text) => ({ from: 'us', text, at });
function shop() {
  const made = [];
  return { made, facts: [{ title: 'The table', text: 'Ana has table 14, for $ 185.000', open: (s) => s.known === true, instead: 'You get it when you know who they are.' }],
    tools: [
      { name: 'who_are_you', about: '.', input: { type: 'object' }, open: (s) => !s.known, run: async (i) => (i.code === '77' ? { tell: 'yes', state: { known: true } } : { tell: 'no' }) },
      { name: 'book', about: '.', input: { type: 'object' }, open: (s) => s.known === true, terms: async (i) => (i.people > 8 ? { no: 'eight at most' } : `Mesa para ${i.people}, el martes 29 de diciembre, por $ 90.000`), run: async (i) => { made.push(i); return { tell: 'booked' }; } },
    ] };
}
const go = (s, model, history, state = {}) => turn({ model, context: {}, who: 'You are Eva.', aim: 'Book tables.', facts: s.facts, tools: s.tools, history, state, now: at, timeZone: 'America/Bogota' });

test('what is closed never reaches the model, and opens when the server knows', async () => {
  const s = shop(), m = script({ calls: [{ name: 'who_are_you', input: { code: '77' } }] }, 'Es la mesa 14, por $185.000.');
  const r = await go(s, m, [them('hola, soy Ana, 77')]);
  assert.ok(!JSON.stringify(m.asked[0]).includes('185'), 'it was given too early');
  assert.ok(JSON.stringify(m.asked[1]).includes('185'));
  assert.equal(r.say, 'Es la mesa 14, por $185.000.'); assert.equal(r.state.known, true);
});
test('a tool that is closed does not run', async () => {
  const s = shop(), r = await go(s, script({ calls: [{ name: 'book', input: { people: 2 } }] }, '¿Quién habla?'), [them('resérveme')]);
  assert.equal(r.state.pending, undefined); assert.deepEqual(s.made, []);
});
const TERMS = 'Mesa para 4, el martes 29 de diciembre, por $ 90.000', asks = { calls: [{ name: 'book', input: { people: 4 } }] };
test('what binds is told with the words of the server, and done when they accept it', async () => {
  const s = shop(), a = await go(s, script(asks, 'NO, they have not been told the price', 'Le queda así: {{terms}}. ¿Le sirve?'), [them('para cuatro el martes')], { known: true });
  assert.equal(a.say, `Le queda así: ${TERMS}. ¿Le sirve?`); assert.deepEqual(s.made, []); assert.equal(a.state.pending.told, true);
  const m = script(asks, 'YES', 'Listo, quedó reservada.'), b = await go(s, m, [them('para cuatro el martes'), us(a.say), them('Sí, perfecto')], a.state);
  assert.ok(m.asked[0].system.includes(TERMS), 'it does not know what they are answering'); assert.deepEqual(s.made, [{ people: 4 }]); assert.equal(b.state.pending, null); assert.equal(b.did[0].tool, 'book');
});
test('who has asked for exactly that is not asked again', async () => {
  const s = shop(), r = await go(s, script(asks, 'YES', 'Listo.'), [them('sí, para cuatro, el martes 29, por los 90.000 que dice la página')], { known: true });
  assert.deepEqual(s.made, [{ people: 4 }]); assert.equal(r.say, 'Listo.');
});
test('a yes with a change does nothing, and terms that the business does not allow are not even asked', async () => {
  const s = shop(), state = { known: true, pending: { tool: 'book', terms: TERMS, told: true } };
  const r = await go(s, script(asks, 'NO, they want six', 'Entiendo: {{terms}}, ¿o para seis?'), [us(TERMS), them('sí pero para seis')], state); assert.deepEqual(s.made, []); assert.ok(r.say);
  const m = script({ calls: [{ name: 'book', input: { people: 9 } }] }, 'Son ocho como mucho.'); await go(s, m, [them('para nueve')], { known: true }); assert.equal(m.asked.length, 2); assert.match(JSON.stringify(m.asked[1]), /eight at most/); assert.deepEqual(s.made, []);
});
test('a figure that is nowhere, a repeated sentence and terms that are not told go back', async () => {
  const s = shop(), old = 'Cuénteme para cuántas personas sería la mesa que necesita.';
  const r = await go(s, script('Son $ 45.000.', old, 'Con gusto. ¿Cuántos van?'), [them('hola'), us(old), them('¿cuánto vale?')]);
  assert.equal(r.sentBack.length, 2); assert.equal(r.say, 'Con gusto. ¿Cuántos van?');
  const q = await go(s, script({ calls: [{ name: 'book', input: { people: 2 } }] }, 'NO, the price', 'Listo, ya le reservé.', 'Sería: {{terms}}. ¿Le parece?'), [them('para dos')], { known: true });
  assert.match(q.say, /Mesa para 2/); assert.equal(q.sentBack.length, 1);
});
test('when it is with a person of the business the agent is silent, and when it finds no answer it gives it to one', async () => {
  const s = shop(), m = script(); assert.equal((await go(s, m, [them('hola')], { withStaff: 'they asked' })).say, ''); assert.equal(m.asked.length, 0);
  const r = await turn({ model: script('Son $ 999.', 'Son $ 999.'), context: {}, who: '.', aim: '.', facts: [], tools: [], history: [them('?')], state: {}, now: at, timeZone: 'America/Bogota', steps: 2 });
  assert.equal(r.say, ''); assert.ok(r.staff);
});
test('figures are the same written in any way', () => { assert.deepEqual(figures('$ 1.250.000, 1250000, 250 mil, 250k y 12'), ['1250000', '1250000', '250000', '250000']); });
test('what was done is known in the next turn, and is not done twice', async () => {
  const s = shop(), a = await go(s, script(asks, 'YES', 'Listo.'), [them('sí, para cuatro por 90.000')], { known: true }), m = script(asks, 'Ya la tiene.');
  await go(s, m, [them('sí, para cuatro por 90.000'), us('Listo.'), them('gracias')], a.state);
  assert.equal(s.made.length, 1); assert.ok(m.asked[0].system.includes(TERMS)); assert.match(JSON.stringify(m.asked[1]), /alreadyDone/);
});
test('calls written as text are found in any form', () => {
  const one = { name: 'a', input: { t: 'x } y' } };
  for (const t of [JSON.stringify({ calls: [one] }), `Voy.\n\`\`\`json\n${JSON.stringify({ calls: [one] })}\n\`\`\``, JSON.stringify(one)]) assert.deepEqual(asked(t), [one]);
  assert.equal(asked(`${JSON.stringify({ calls: [one] })}\n${JSON.stringify({ calls: [one] })}`).length, 2); assert.deepEqual(asked('Son {dos} mesas'), []);
});
