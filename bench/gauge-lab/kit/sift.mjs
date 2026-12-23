// Checks written by hand and rules written as a contract come from the same brief and fail in different ways. A check by hand asks for
// what its author believed, right or wrong. So each contract is served as if it were the finished service and takes the checks: one that
// the contracts contradict is not asked of the real service. A check that meets a case that the brief does not say contradicts nobody.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load } from './check.mjs';
import { serve, OPEN } from './serve.mjs';

const lib = () => import('./lib.mjs').catch(() => import('../../suites/lib.mjs'));
const HERE = path.dirname(fileURLToPath(import.meta.url));

export async function byHand(files) {
  const tests = [];
  for (const [i, f] of files.entries()) for (const t of (await import(pathToFileURL(path.resolve(f)).href)).tests) tests.push({ ...t, id: `hand${files.length > 1 ? i + 1 : ''}-${t.id}` });
  return tests;
}

// Runs the checks and says which ones failed, and which of those had met a case that the brief does not say.
export async function runByHand(tests, o, { tag = '' } = {}) {
  const { makeCtx, runSuite } = await lib(); const open = new Set();
  const results = await runSuite('hand', tests, (id, signal) => {
    const ctx = makeCtx({ ...o, prefix: `${tag}${id}`, signal }); const { req } = ctx;
    ctx.req = async (...a) => { const r = await req.apply(ctx, a); if (r.status === 409 && String(r.text).includes(OPEN)) open.add(id); return r; };
    return ctx;
  }, { stopAtFirstFailure: false });
  return results.map((r) => ({ ...r, open: open.has(r.id) }));
}

// With three contracts, two have to contradict a check. The answer is kept, because it depends only on the files.
export async function sift(contracts, tests, files) {
  const texts = [...contracts, ...files, ...fs.readdirSync(HERE).filter((f) => f.endsWith('.mjs')).sort().map((f) => path.join(HERE, f))].map((f) => fs.readFileSync(f, 'utf8'));
  const day = new Date().toISOString().slice(0, 10);
  const file = path.join(os.tmpdir(), `contract-sift-${createHash('sha256').update(JSON.stringify([day, texts])).digest('hex').slice(0, 24)}.json`);
  let votes;
  try { votes = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {
    votes = [];
    for (const c of contracts) {
      const { k, problems } = await load(c, { copies: false });
      if (problems.length) continue; // a contract that does not load has no vote
      const { startPsp } = k.provider ? await import('./psp.mjs').catch(() => import('../../src/psp.mjs')) : {};
      const psp = await startPsp?.(); const keys = { adminKey: 'sift-key', webhookSecret: 'sift-secret' };
      const app = await serve(k, { port: 0, ...keys, pspUrl: psp && `http://127.0.0.1:${psp.port}` });
      try { votes.push(Object.fromEntries((await runByHand(tests, { base: `http://127.0.0.1:${app.port}`, ...keys, psp: psp?.client })).filter((r) => !r.pass && !r.open).map((r) => [r.id, String(r.error).slice(0, 300)]))); } finally { await app.close(); await psp?.close(); }
    }
    try { fs.writeFileSync(`${file}.${process.pid}`, JSON.stringify(votes)); fs.renameSync(`${file}.${process.pid}`, file); } catch { /* next time it is asked again */ }
  }
  const dropped = tests.filter((t) => votes.length && votes.filter((v) => v[t.id]).length >= Math.min(2, votes.length)).map((t) => ({ id: t.id, name: t.name, error: votes.find((v) => v[t.id])[t.id] }));
  return { kept: tests.filter((t) => !dropped.some((d) => d.id === t.id)), dropped, votes };
}
