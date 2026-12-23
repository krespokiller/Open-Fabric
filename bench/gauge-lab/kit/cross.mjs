// Two contracts of the same brief, written apart. Each one runs as a service, and the checks of the other are sent to it. Every
// difference is a sentence that somebody read wrong, or one that the brief left out. No product is needed, and no language model.
import { load, plan, checksOf, runChecks, connect } from './check.mjs';
import { OPEN, serve } from './serve.mjs';

const secret = { adminKey: 'admin-key', webhookSecret: 'secret' };
// What the checks of `a` find in the service made from `b`: one example of each kind of difference, the shortest.
export async function differences(a, b, { ms = 4000 } = {}) {
  const { startPsp } = await import('./psp.mjs').catch(() => import('../../src/psp.mjs'));
  const psp = await startPsp();
  const app = await serve(b, { ...secret, pspUrl: `http://127.0.0.1:${psp.port}` });
  const link = connect(a, { base: `http://127.0.0.1:${app.port}`, ...secret, psp: a.provider ? psp.client : null, hurry: true });
  const kinds = new Map(); let n = 0;
  try {
    for (const c of checksOf(a, plan(a, { ms }), link).filter((x) => /^(story|bad)-/.test(x.id))) { // calls at the same moment and repeated ones follow from these
      app.reset(); await psp.client.reset(); n++;
      const [r] = await runChecks([c]);
      if (r.pass) continue;
      const [before, what] = String(r.error).split('\n=> ');
      const call = /(GET|POST|PUT|PATCH|DELETE) (\S+)/.exec(before.split('\n').at(-1) || '')?.[0] || '';
      const kind = what.includes(OPEN) ? what.slice(what.indexOf(OPEN), what.indexOf(OPEN) + 60) + (what.includes(`${OPEN}: `) ? '' : `${call} ${what}`.slice(0, 40)) : `${call} ${what}`.replace(/[a-z]+_[0-9a-f]{12}|\d+/g, '#').replace(/Full answer.*/s, '').slice(0, 160);
      const old = kinds.get(kind);
      if (!old || r.error.length < old.error.length) kinds.set(kind, { error: r.error, times: (old?.times || 0) + 1 }); else old.times++;
    }
  } finally { await app.close(); await psp.close(); }
  return { n, kinds: [...kinds.values()].sort((x, y) => y.times - x.times) };
}

export async function compareWith(file, other, ms) {
  const mine = await load(file); const theirs = await load(other);
  for (const [f, l] of [[file, mine], [other, theirs]]) if (l.problems.length) { console.log(`${f} has problems. Run "check" on it first:\n${l.problems.map((p) => `- ${p}`).join('\n')}`); return 1; }
  const [one, two] = [await differences(mine.k, theirs.k, { ms }), await differences(theirs.k, mine.k, { ms })];
  const show = (d) => d.kinds.slice(0, 9).map((k) => `(${k.times} time${k.times > 1 ? 's' : ''})\n${k.error.length > 1800 ? `...${k.error.slice(-1800)}` : k.error}`).join('\n\n');
  if (one.kinds.length) console.log(`## Your rules ask for one thing, and the other contract does another ("expected" and "must" are yours, "got" is the other)\n\n${show(one)}\n`);
  if (two.kinds.length) console.log(`## The other contract asks for one thing, and your rules do another ("expected" and "must" are the other's, "got" is yours)\n\n${show(two)}\n`);
  console.log(one.kinds.length + two.kinds.length ? `${one.kinds.length + two.kinds.length} kinds of difference. "The brief does not say" is the answer of a contract that marks the case with x.unsure or any.` : `No differences in ${one.n + two.n} checks.`);
  return one.kinds.length + two.kinds.length ? 1 : 0;
}
