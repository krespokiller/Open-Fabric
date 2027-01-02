// The gate at the end of each station: no model, and nobody is asked whether it works. The project is started as whoever receives it will start it, on a database that nobody has used.
//   node gate.mjs --project DIR --out FILE --pg-admin-url URL [--port 8080] [--eyes DIR]     --eyes: it looks at every screen too (eyes.mjs), and leaves the pictures in DIR
// Builds, starts on an empty database, puts in the data twice, runs the checks, and starts again on the same database. It ends with 1 if something fails, and FILE says what, for a session with requests/mend.md.
// Born on 2026-12-28: six stations of an application said that they had finished, and the last one had left it unable to start on an empty database. Each had looked at it on its own, already used.
// It leaves its database behind: nothing is deleted.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { leftOf } from './promises.mjs';
import { prove } from './proofs.mjs';
import { eyes } from './eyes.mjs';
import { world } from './world.mjs';
import { COPIES, SOUND } from './pieces/ledger/ledger.ts';

const UNKEPT = 'Promises of the order that are not kept when they are tried', KEY = 'dev-admin-key', wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
/** The end of what a program said, which is where it says why it failed. */
export const tail = (text, most = 2500) => { const t = String(text ?? '').replace(/\u001b\[[\d;]*m/g, '').trim(); return t.length > most ? `(...)\n${t.slice(-most)}` : t; };
/** What is given to who mends it: each step that failed, with the command and what it said. */
export const report = (fails) => `# What the gate found\n\nThe project was started on a database that nobody had used, as whoever receives it will do.\n\n${fails.map((f) => `## ${f.step}\n\n\`${f.command}\`\n\n\`\`\`\n${f.whole ? f.said : tail(f.said)}\n\`\`\``).join('\n\n')}\n`;

/** True when the only thing that keeps the gate closed is promises that are not kept: it builds, takes its data, starts and passes its checks. Then those proofs can be put aside and the rest of what the session did is kept (E85: two heaps of six were thrown away for one or two promises in each). */
export const onlyUnkept = (fails) => fails.some((f) => f.step === UNKEPT) && fails.every((f) => f.step === UNKEPT || f.step === 'What the server said meanwhile') && refused(fails).size > 0;

/** Which proofs were not taken, and what was said of each one. */
export const refused = (fails) => new Map((fails.find((f) => f.step === UNKEPT)?.said ?? '').split('\n\n').map((x) => x.match(/^(\d+)\. ([\s\S]*)/)).filter(Boolean).map((m) => [Number(m[1]), m[2]]));

export async function gate(project, admin, port, look, proofs, need = []) {
  const fails = [], base = `http://127.0.0.1:${port}`;
  const empty = () => {
    const db = `ofgate_${randomBytes(4).toString('hex')}`, url = new URL(admin); url.pathname = `/${db}`;
    const made = spawnSync('psql', [admin, '-v', 'ON_ERROR_STOP=1', '-qc', `CREATE DATABASE ${db}`], { encoding: 'utf8' }); if (made.status !== 0) throw new Error(made.stderr);
    return url.href;
  };
  const few = { PATH: process.env.PATH, HOME: '/nonexistent', NEXT_TELEMETRY_DISABLED: '1' };
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) few.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH; if (process.env.NODE_PATH) few.NODE_PATH = process.env.NODE_PATH;
  const env = { ...few, DATABASE_URL: empty(), ADMIN_KEY: KEY, BASE_URL: base }, scripts = JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8')).scripts ?? {};
  // An application that has the ledger of the line (pieces/ledger) is asked, after its data and its checks, whether its money adds up. It is the ledger that answers, not the builder.
  const adds = () => {
    const ask = (sql) => spawnSync('psql', [env.DATABASE_URL, '-AtXqc', sql], { encoding: 'utf8' });
    if (ask("SELECT to_regclass('ledger_money') IS NOT NULL").stdout?.trim() !== 't') return;
    const r = ask(SOUND); if (r.status !== 0 || r.stdout.trim()) fails.push({ step: 'The ledger does not add up', command: 'ledger/ledger.ts: sound(db)', said: r.stdout.trim() || r.stderr });
    // And whether a table of the builder repeats what the ledger holds: a second book, which says another thing the first time that a debt is forgiven or a payment placed (E96).
    const c = ask(COPIES); if (c.status !== 0 || c.stdout.trim()) fails.push({ step: 'A second book beside the ledger', command: 'ledger/ledger.ts: copies(db)', said: c.stdout.trim() ? `${c.stdout.trim()}\nA table of yours may hold the number of a payment or of a debt of the ledger, never its amount beside it, and never the evidence of a payment with its amount: keep the number and ask the ledger (receipt, payments, one, thing), or keep neither. What a payment was for is the kind and the of of its debt; who paid and how go in take (ledger/README.md).` : c.stderr });
  };
  const run = (step, args, minutes = 10) => {
    const r = spawnSync('npm', args, { cwd: project, env, encoding: 'utf8', timeout: minutes * 60000, maxBuffer: 1e8 }), good = r.status === 0;
    if (!good) fails.push({ step, command: `npm ${args.join(' ')}`, said: `${r.stdout ?? ''}\n${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}` });
    return good;
  };
  if (!run('It does not build', ['run', 'build'])) return fails;
  const start = async (step, work, at = port) => {
    const base = `http://127.0.0.1:${at}`; let said = ''; const app = spawn('npm', ['start', '--', '-p', String(at)], { cwd: project, detached: true, env: { ...env, BASE_URL: base, NODE_ENV: 'production', PORT: String(at), COOKIE_SECURE: 'false', PUBLIC_URL: base } });
    for (const s of [app.stdout, app.stderr]) s.on('data', (d) => { said += d; });
    try {
      let up = false; for (let i = 0; i < 90 && !up; i++) { up = await fetch(`${base}/`).then((r) => r.status < 500, () => false); if (!up) await wait(500); }
      if (!up) fails.push({ step, command: `PORT=${at} npm start -- -p ${at}`, said: said || 'it said nothing' }); else await work(() => said);
    } finally { try { process.kill(-app.pid); } catch { /* it had already ended */ } await wait(1500); }
  };
  await start('It does not start on an empty database', async (said) => {
    for (const s of ['seed', 'check']) if (!scripts[s]) fails.push({ step: `There is no ${s}`, command: `npm run ${s}`, said: 'package.json does not have it' });
    const before = fails.length;
    if (scripts.seed && run('The data does not go into an empty database', ['run', 'seed'])) run('The data cannot be put in twice', ['run', 'seed']);
    // It looks before the checks, which fill the database with things that no client would write.
    if (look && fails.length === before) { fs.mkdirSync(look, { recursive: true }); process.env.ADMIN_KEY = KEY; process.env.BASE_URL = base; fails.push(...await eyes(project, base, { out: look })); }
    // Until 2027-01-02 the ledger was asked only after the proofs, and a conductor that gives no proofs never asked it: two arms were built behind a gate that was said to look for a second book and did not (E96, E97).
    if (scripts.check && !(proofs && fails.length === before)) { run('The checks fail on a database that was empty', ['run', 'check'], 20); adds(); }
    if (fails.length > before) fails.push({ step: 'What the server said meanwhile', command: 'npm start', said: said() });
  });
  // Each promise of the order that has its proof is done again, on this same day (proofs.mjs), and on a database of its own: the eyes press what they see, and they had cancelled the visits that four proofs looked for (E82).
  if (proofs && !fails.length) {
    env.DATABASE_URL = empty(); const outside = await world(); Object.assign(env, outside.env); // the proofs are done with the companies outside connected, and the checks without them, as on the first day
    try { await start('It does not start on an empty database', async (said) => {
      run('The data does not go into an empty database', ['run', 'seed']);
      process.env.ADMIN_KEY = KEY; const all = await prove(project, base, { out: proofs }), bad = all.filter((r) => !r.ok);
      if (bad.length) fails.push({ step: UNKEPT, command: 'node checks/prove.mjs', whole: true, said: `Without numbers it does the ${all.length} proofs one after the other. They were done so, on a new database with its data put in once. These were not kept; alone they may be, if another one changes what they look for:\n\n${bad.map((r) => `${r.n}. ${r.said}`).join('\n\n')}` });
      const file = path.join(project, 'PROVED.md'), left = leftOf(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''), none = need.filter((n) => !left.has(n) && !fs.existsSync(path.join(project, 'checks', 'promises', `${n}.mjs`)));
      if (none.length) fails.push({ step: 'Promises of the order that nobody has tried', command: `node checks/prove.mjs ${none.join(' ')}`, whole: true, said: `PROMISES.md has them, and says how the others are proved in checks/promises. These have no proof there, and no line in PROVED.md that says "NUMBER. left: why":\n\n${none.join(', ')}\n\nDo each one on the screens as that person, build what is missing, and leave its proof.` });
      if (fails.length) fails.push({ step: 'What the server said meanwhile', command: 'npm start', said: said() });
    }); } finally { outside.stop(); for (const k of Object.keys(outside.env)) delete env[k]; }
    // The checks on a database of their own, with its data and nothing else. Until 2026-12-31 they ran on the one the proofs had used: with 56 proofs it had no machine left to rent, the checks failed there and nowhere else, and thirteen sessions looked for a fault that the application did not have (E87).
    if (scripts.check) { env.DATABASE_URL = empty(); await start('It does not start on an empty database', async (said) => { const before = fails.length; if (run('The data does not go into an empty database', ['run', 'seed'])) { run('The checks fail on a database that was empty', ['run', 'check'], 20); adds(); } if (fails.length > before) fails.push({ step: 'What the server said meanwhile', command: 'npm start', said: said() }); }); }
  }
  // At another port: an application had the port of the gate written in its start command, and only the gate could open it (E80).
  if (!fails.length) await start('It does not start again, on the database that it made and at the port that it is given', async () => {}, port + 400);
  return fails;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { project: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, port: { type: 'string', default: '8080' }, eyes: { type: 'string' } } });
  const fails = await gate(path.resolve(v.project), v['pg-admin-url'], Number(v.port), v.eyes && path.resolve(v.eyes));
  if (fails.length) fs.writeFileSync(v.out, report(fails));
  console.log(fails.length ? `the gate stays closed: ${fails.map((f) => f.step).join('; ')}` : 'the gate opens');
  process.exit(fails.length ? 1 : 0);
}
