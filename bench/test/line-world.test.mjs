import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, signed, translate } from '../line/pieces/provider/provider.ts';
import { charges, envOf, messages, notice, SECRET, translation, world } from '../line/world.mjs';

const port = 18390;
test('its translation is a good one, and what it signs is taken as theirs', () => {
  const t = translation('pretend-two', port), n = notice({ id: 'a', state: 'RETURNED', amount: 5000, reference: 'R1' }), env = { PRETEND_SECRET: SECRET };
  assert.deepEqual(check(t), []); assert.equal(signed(t, n.body, new Headers(n.headers), env), true);
  const f = notice({ id: 'a', amount: 5000, reference: 'R1', false_: true }); assert.equal(signed(t, f.body, new Headers(f.headers), env), false);
  assert.deepEqual(translate(t, JSON.parse(n.body)).notice, { id: 'a', state: 'returned', inUnits: '5000', inCents: '500000', currency: 'COP', reference: 'R1', at: null });
});
test('what the application sends arrives there, and a charge is given its link', async () => {
  const w = await world(port), again = await world(port);
  try {
    assert.deepEqual(again.env, w.env); assert.deepEqual(w.env, envOf(w.env.NODE_EXTRA_CA_CERTS, port));
    await fetch(w.env.SMS_URL, { method: 'POST', body: JSON.stringify({ to: '+57 310 555 0101', text: 'code 1' }) }); await fetch(w.env.WHATSAPP_URL, { method: 'POST', body: JSON.stringify({ to: '3105550102', text: 'hello' }) });
    assert.deepEqual((await messages('3105550101', port)).map((m) => [m.by, m.text]), [['sms', 'code 1']]); assert.equal((await messages('', port)).length, 2);
    const code = `import { charge } from './line/pieces/provider/provider.ts'; import { translation } from './line/world.mjs'; console.log(JSON.stringify(await charge(translation('pretend-one', ${port}), { inCents: '500000', currency: 'COP', reference: 'R9' })));`;
    const got = await new Promise((ok) => { import('node:child_process').then(({ execFile }) => execFile('node', ['--input-type=module', '-e', code], { cwd: new URL('..', import.meta.url), env: { ...process.env, ...w.env } }, (e, out, err) => ok(e ? String(err) : JSON.parse(out)))); });
    const [c] = await charges(port); assert.deepEqual(got, { id: c.id, link: c.link }); assert.equal(c.reference, 'R9'); assert.equal(c.amount, 5000);
  } finally { again.stop(); w.stop(); }
});
