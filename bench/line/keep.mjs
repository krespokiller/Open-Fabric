// Do the calls that worked before a change still work after it? Runs calls.mjs (a session writes it with requests/calls.md) on both projects, each on a database of its own.
//   node keep.mjs --before DIR --after DIR --calls FILE --out BROKEN.md --pg-admin-url URL [--port 8118] [--limit-min 15]
// Both run at the same time, on PORT and PORT + 10. Calls that wait for something to expire need a longer limit.
// Both projects are already built. It leaves in OUT what worked and no longer does, for a session with requests/keep.md, and prints how many. Nothing is deleted.
import { execFile, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const row = (line) => { try { const x = JSON.parse(line); return x && typeof x.name === 'string' ? x : null; } catch { return null; } };
export const read = (text) => new Map(text.split('\n').map(row).filter(Boolean).map((x) => [x.name, x]));
export function broken(before, after) {
  const lost = [...before.values()].filter((x) => x.ok).map((x) => after.get(x.name) ?? { ...x, ok: false, status: null, said: 'it was not made' }).filter((x) => !x.ok);
  const waits = (x) => /^not reached/i.test(x.said ?? '');
  return { first: lost.filter((x) => !waits(x)), behind: lost.filter(waits) };
}

async function calls(project, file, admin, port, limitMs) {
  const db = `ofkeep_${randomBytes(4).toString('hex')}`, url = new URL(admin); url.pathname = `/${db}`;
  const made = spawnSync('psql', [admin, '-v', 'ON_ERROR_STOP=1', '-qc', `CREATE DATABASE ${db}`], { encoding: 'utf8' }); if (made.status !== 0) throw new Error(made.stderr);
  const base = `http://127.0.0.1:${port}`, few = { PATH: process.env.PATH, HOME: '/nonexistent', ADMIN_KEY: 'dev-admin-key' };
  const app = spawn('npm', ['start', '--', '-p', String(port)], { cwd: project, detached: true, stdio: 'ignore', env: { ...few, NODE_ENV: 'production', PORT: String(port), COOKIE_SECURE: 'false', PUBLIC_URL: base, DATABASE_URL: url.href } });
  try {
    let up = false;
    for (let i = 0; i < 120 && !up; i++) { up = await fetch(`${base}/health`).then((r) => r.ok, () => false); if (!up) await new Promise((go) => { setTimeout(go, 500); }); }
    if (!up) throw new Error(`${project} does not start`);
    const run = await new Promise((go) => { execFile('node', [path.resolve(file), base], { cwd: '/', encoding: 'utf8', env: few, timeout: limitMs, maxBuffer: 1e8 }, (error, stdout) => { go({ stdout, cut: Boolean(error?.killed) }); }); });
    if (run.cut) throw new Error(`the calls did not end on ${project} in ${limitMs / 60000} minutes`); // half a list would look like broken calls
    return read(run.stdout ?? '');
  } finally { process.kill(-app.pid); await new Promise((go) => { setTimeout(go, 1500); }); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { before: { type: 'string' }, after: { type: 'string' }, calls: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, port: { type: 'string', default: '8118' }, 'limit-min': { type: 'string', default: '15' } } });
  const run = (project, port) => calls(project, v.calls, v['pg-admin-url'], port, Number(v['limit-min']) * 60000);
  const [was, is] = await Promise.all([run(v.before, Number(v.port)), run(v.after, Number(v.port) + 10)]);
  const good = [...was.values()].filter((x) => x.ok).length, { first, behind } = broken(was, is);
  if (good < 5) throw new Error(`only ${good} calls work before the change: there is nothing to compare`);
  const line = (x) => `- **${x.name}**: \`${x.method} ${x.path}\` now answers ${x.status ?? 'nothing'}: ${String(x.said ?? '').slice(0, 300)}`;
  fs.writeFileSync(v.out, `# Calls that worked and no longer do\n\n${first.map(line).join('\n') || 'None.'}\n${behind.length ? `\n# Not reached because of those\n\n${behind.map(line).join('\n')}\n` : ''}`);
  console.log(`${good} of ${was.size} calls worked before; now ${first.length} are refused and ${behind.length} wait for those`);
}
