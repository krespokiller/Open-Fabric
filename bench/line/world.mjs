// The companies that are outside, for whoever builds and for the gate: one that sends SMS and WhatsApp, and two that charge. Nothing real is sent and nothing is paid. In the project it is checks/world.mjs.
//   node checks/world.mjs npm start          starts the outside and then the application, with the variables of the environment that connect it
// It was born on 2026-12-30: three promises about payments that come twice or go back were left without trying because there was no secret to sign a notice with, and nobody had tried them before (E84).
import { spawn, spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PORT = Number(process.env.WORLD_PORT) || 8390, SECRET = 'pretend-secret', INBOUND = 'pretend-inbound', HEADER = 'x-pretend-signature';
const base = (port) => ({ messages: `http://127.0.0.1:${port}`, charges: `https://localhost:${port + 1}` });
/** The variables that connect an application to it. The certificate is only for this machine. */
export const envOf = (cert, port = PORT) => ({
  SMS_URL: `${base(port).messages}/sms`, SMS_TOKEN: 'pretend', WHATSAPP_URL: `${base(port).messages}/whatsapp`, WHATSAPP_TOKEN: 'pretend', WHATSAPP_INBOUND_SECRET: INBOUND,
  PRETEND_SECRET: SECRET, PRETEND_SECRET_API: 'pretend', PROVIDER_KEYS_SECRET: 'pretend-secret-that-closes-the-keys', NODE_EXTRA_CA_CERTS: cert,
});
/** The translation (provider/README.md) of `pretend-one` or `pretend-two`, to be kept and turned on as the owner would. The key that signs their notices is SECRET. */
export const translation = (name = 'pretend-one', port = PORT) => ({
  name, secret: 'PRETEND_SECRET', signature: { kind: 'hmac', header: HEADER, encoding: 'hex' }, where: { id: 'id', state: 'state', amount: 'amount', reference: 'reference', currency: 'currency' },
  words: { PAID: 'received', FAILED: 'refused', RETURNED: 'returned', PENDING: 'waiting' }, amountIn: 'whole',
  ask: { url: `${base(port).charges}/${name}`, body: { amount: '{{number:amount}}', reference: '{{reference}}', currency: '{{currency}}' }, gives: { id: 'id', link: 'link' } },
});
/** One notice, ready to be sent to the address of the application that receives them: `outside(address, notice({ id, state, amount, reference }))`. With `false_: true` whoever sends it is not them. */
export function notice({ id, state = 'PAID', amount, reference, currency = 'COP', false_ }) {
  const body = JSON.stringify({ id, state, amount, reference, currency });
  return { method: 'POST', headers: { 'content-type': 'application/json', [HEADER]: createHmac('sha256', false_ ? 'another' : SECRET).update(body).digest('hex') }, body };
}
/** What was sent to a telephone, newest first: `{ at, by: 'sms' | 'whatsapp', to, text }`. */
export const messages = async (to, port = PORT) => (await (await fetch(`${base(port).messages}/?to=${encodeURIComponent(to ?? '')}`)).json());
/** The charges that the application asked for, newest first: `{ at, by, id, link, amount, reference }`. */
export const charges = async (port = PORT) => (await (await fetch(`${base(port).messages}/charges`)).json());

const digits = (x) => String(x ?? '').replace(/\D/g, '');
/** Starts it, and gives back the variables and how it is stopped. If there is one already at that port, that one serves. */
export async function world(port = PORT) {
  const dir = path.join(os.tmpdir(), `pretend-world-${port}`), cert = path.join(dir, 'cert.pem'), key = path.join(dir, 'key.pem');
  if (await fetch(base(port).messages).then((r) => r.headers.get('x-pretend') === 'yes', () => false)) return { env: envOf(cert, port), stop() {} };
  fs.mkdirSync(dir, { recursive: true });
  const made = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30', '-keyout', key, '-out', cert, '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { encoding: 'utf8' });
  if (made.status !== 0) throw new Error(`openssl is needed for the pretend providers: ${made.stderr ?? made.error}`);
  const sent = [], asked = [], read = async (q) => { let raw = ''; for await (const d of q) raw += d; try { return JSON.parse(raw); } catch { return { body: raw }; } };
  const give = (r, x) => { r.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'x-pretend': 'yes' }); r.end(JSON.stringify(x, null, 1)); };
  const one = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), by = u.pathname.slice(1), to = digits(u.searchParams.get('to')).slice(-10);
    if (q.method === 'POST') { sent.unshift({ at: new Date().toISOString(), by, ...await read(q) }); return give(r, { ok: true, id: `m-${sent.length}` }); }
    give(r, by === 'charges' ? asked : to ? sent.filter((m) => digits(m.to ?? m.phone).endsWith(to)) : sent);
  });
  const two = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, async (q, r) => {
    const b = await read(q), id = `ch-${asked.length + 1}-${randomBytes(2).toString('hex')}`, link = `https://pay.example/${id}`;
    asked.unshift({ at: new Date().toISOString(), by: q.url.slice(1), id, link, ...b }); give(r, { id, link });
  });
  await Promise.all([[one, port], [two, port + 1]].map(([s, p]) => new Promise((ok, no) => { s.once('error', no); s.listen(p, '127.0.0.1', ok); })));
  return { env: envOf(cert, port), stop() { for (const s of [one, two]) { s.close(); s.closeAllConnections(); } } };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { env, stop } = await world(), [command, ...args] = process.argv.slice(2);
  if (!command) console.log(`${Object.entries(env).map(([k, x]) => `${k}=${x}`).join('\n')}\n\nIt is on until you stop it.`);
  else { const app = spawn(command, args, { stdio: 'inherit', env: { ...process.env, ...env } }); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => app.kill(s)); app.on('exit', (c) => { stop(); process.exit(c ?? 1); }); }
}
