// A conductor whose judge is not the builder: the things that an order asks for are dealt out in heaps, one session builds each heap, and another one, which cannot see how the application is made, tries each thing on the screens and answers yes or no.
//   node judge.mjs --have PROJECT --things FILE.json[,FILE.json] --out DIR --pg-admin-url URL [--modules DIR] [--port 8080] [--heap 10] [--max-cost-usd 1.75] [--model haiku] [--hide DIR,...] [--back 1] [--judge yes] [--again 3] [--request NAME]
// Born on 2026-12-31: a version that was not let go until each thing had a proof went from 19 things proved to 56, and two people saw one and two looks more of 60. The proofs were the builder's own, and 32 of 34 tried less than the thing says (E87).
// --things: lists like those of promises.mjs and table.mjs ({ order, promises: [{ n, who, does, sees }] }). With several, a heap is taken from each in turn.
// For each heap: a session builds (requests/judged.md), the gate looks (it builds, starts on an empty database, puts in the data twice, goes in as each person, runs the checks), the application is started on a new database with its data,
// and a session that sees only the things, how one goes in and how the server is called tries them (requests/examine.md). What it answers no goes back to a builder once (requests/judged-no.md), and is tried once more.
// --back 0: what was answered no does not go back, and the money goes to the next heap. --judge no: nobody tries the things (requests/heap.md), to compare with; what a builder says in DONE.md that it left, and what the gate did not take, is given again at the end, while a deal still builds something and at most --again times (--again 0: it is not). What is left without an answer is asked once more. --request NAME: the builder of a heap is given requests/NAME.md in place of those (round: the things are what a client says after using the application).
// --hide: folders that the one who tries cannot see, besides those of this run where the application is built. DIR/held.json says what was answered for each thing; DIR/line.json, each session.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gate, report } from './gate.mjs';
import { heapsOf, written as thingsOf } from './promises.mjs';
import { world } from './world.mjs';

/** The part of a plan that says who the people are and how each one goes in: all that the one who tries knows of them. */
export const howOf = (plan) => { let on = false; return plan.split('\n').filter((l) => { if (/^## /.test(l)) on = /c[oó]mo entra|qui[eé]n entra|personas|entrada|how .* (goes|gets) in|people/i.test(l); return on; }).join('\n').trim(); };
/** What was answered, from the file that the one who tries leaves. Whatever is not yes, no or cannot was not answered. */
export const verdictsOf = (text, numbers) => { let all = []; try { all = JSON.parse(text); } catch { /* a file cut half way answers nothing */ } return new Map((Array.isArray(all) ? all : []).filter((x) => numbers.includes(Number(x?.n)) && /^(yes|no|cannot)$/.test(String(x.answer).trim().toLowerCase())).map((x) => [Number(x.n), { answer: String(x.answer).trim().toLowerCase(), saw: String(x.saw ?? '') }])); };
/** What the builder of a heap says that it left: the numbers whose last line in DONE.md is not `number. done`, with what it wrote when it says left. A number with no line was left too. */
export const undoneOf = (text, numbers) => { const last = new Map(); for (const m of text.matchAll(/^[ \t]*(?:[-*][ \t]*)?\**(\d+)\**\.[ \t]*\**(done|left)\**[ \t]*:?[ \t]*(.*)$/gim)) last.set(Number(m[1]), { said: m[2].toLowerCase(), why: m[3].trim() }); return new Map(numbers.filter((n) => last.get(n)?.said !== 'done').map((n) => [n, last.get(n)?.why ?? ''])); };
/** A heap from each list in turn, so that no list waits for the money that another one spends. */
/** Whether what was left is dealt once more: there is something left, fewer deals than `most` were made, and the last deal built at least one of the things that it was given. */
export const dealtAgain = (round, most, dealt, left) => left > 0 && round < most && (round === 0 || left < dealt);
export const inTurn = (lists, most) => { const hs = lists.map((l) => heapsOf(l.promises, most)); return Array.from({ length: Math.max(0, ...hs.map((h) => h.length)) }, (_, i) => hs.flatMap((h, k) => (h[i] ? [{ name: `${k + 1}-${i + 1}`, some: h[i], order: lists[k].order ?? [] }] : []))).flat(); };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: { have: { type: 'string' }, things: { type: 'string' }, out: { type: 'string' }, 'pg-admin-url': { type: 'string' }, modules: { type: 'string' }, model: { type: 'string', default: 'haiku' }, 'max-cost-usd': { type: 'string', default: '1.75' }, port: { type: 'string', default: '8080' }, heap: { type: 'string', default: '10' }, hide: { type: 'string', default: '' }, back: { type: 'string', default: '1' }, judge: { type: 'string', default: 'yes' }, again: { type: 'string', default: '3' }, request: { type: 'string' } } });
  if (!v.have || !v.things || !v.out || !v['pg-admin-url']) { console.error('usage: node judge.mjs --have PROJECT --things FILE.json --out DIR --pg-admin-url URL'); process.exit(2); }
  const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(v.out), built = path.join(out, 'build'), port = Number(v.port), shown = port + 1, wport = 8390 + 2 * (port % 400), done = [];
  const read = (f) => fs.readFileSync(path.join(here, 'requests', `${f}.md`), 'utf8').replaceAll('8080', v.port), total = (k) => done.reduce((a, s) => a + (s[k] || 0), 0), there = (t) => t.replace(/(localhost|127\.0\.0\.1):\d{4,5}/g, `127.0.0.1:${shown}`);
  const WORLD = `checks/world.mjs=${path.join(here, 'world.mjs')}`, LOOK = `interface/look.mjs=${path.join(here, 'pieces', 'interface', 'look.mjs')}`; process.env.WORLD_PORT = String(wport);
  for (const d of ['requests', 'build', 'exam', 'desks']) fs.mkdirSync(path.join(out, d), { recursive: true });

  // Each run has its own copy with its own port written in it: two that began from the same application would try each other's server.
  let project = path.join(built, '0-start');
  if (!fs.existsSync(project)) {
    const from = path.resolve(v.have), file = path.join(project, 'package.json');
    fs.cpSync(from, project, { recursive: true, filter: (f) => !/^[\\/](node_modules|\.next|\.git)([\\/]|$)/.test(f.slice(from.length)) });
    const of = JSON.parse(fs.readFileSync(file, 'utf8')); of.scripts.start = of.scripts.start?.replace(/(-p |--port[= ])\d+/, `$1${v.port}`); fs.writeFileSync(file, `${JSON.stringify(of, null, 2)}\n`);
  }

  /** One session. What it leaves is in DIR/project; a session that is already there is not done again. */
  function session(dir, request, from, { add, hide, cap = 1, minutes = 60 } = {}) {
    const name = path.basename(dir), file = path.join(out, 'requests', `${name}.md`);
    if (fs.existsSync(dir) && !fs.existsSync(path.join(dir, 'session.json'))) { fs.mkdirSync(path.join(out, 'cut'), { recursive: true }); fs.renameSync(dir, path.join(out, 'cut', `${name}-${Date.now()}`)); }
    if (!fs.existsSync(dir)) {
      const left = Number(v['max-cost-usd']) - total('costUsd');
      if (left < 0.15) throw new Error(`the limit of ${v['max-cost-usd']} dollars is spent before ${name}`);
      fs.writeFileSync(file, request);
      const args = ['session.mjs', '--project', from, '--request', file, '--out', dir, '--pg-admin-url', v['pg-admin-url'], '--model', v.model, '--window', '100000', '--max-cost-usd', String(Math.min(left, cap)), '--timeout-min', String(minutes)];
      if (add) args.push('--add', add); if (hide) args.push('--hide', hide); if (v.modules) args.push('--modules', v.modules);
      if (spawnSync('node', args, { cwd: here, stdio: ['ignore', 'inherit', 'inherit'] }).status !== 0) throw new Error(`the session ${name} failed`);
    }
    const s = JSON.parse(fs.readFileSync(path.join(dir, 'session.json'), 'utf8'));
    done.push({ name, ended: s.ended, minutes: s.minutes, costUsd: s.costUsd, turns: s.turns });
    fs.writeFileSync(path.join(out, 'line.json'), JSON.stringify({ stations: done, minutes: total('minutes'), costUsd: total('costUsd') }, null, 2));
    return path.join(dir, 'project');
  }

  /** A builder's session and the gate after it, with two mends at most. What the gate does not take is not taken here either. */
  async function build(name, request, add) {
    project = session(path.join(built, name), request, project, { add });
    for (let n = 1; ; n++) {
      const pass = path.join(path.dirname(project), 'gate.json');
      if (!fs.existsSync(pass)) fs.writeFileSync(pass, JSON.stringify({ fails: await gate(project, v['pg-admin-url'], port, path.join(path.dirname(project), 'look')) }, null, 2));
      const { fails } = JSON.parse(fs.readFileSync(pass, 'utf8'));
      console.log(`${name}: the gate ${fails.length ? `stays closed (${fails.map((f) => f.step).join('; ')})` : 'opens'}`);
      if (!fails.length) return;
      if (n > 2) throw new Error(`the gate stays closed after ${name} and two mends`);
      const file = path.join(path.dirname(project), 'GATE.md'); fs.writeFileSync(file, report(fails));
      project = session(path.join(built, `${name}-mend-${n}`), read('mend'), project, { add: `GATE.md=${file},${LOOK}` });
    }
  }

  /** The application as the client will have it on the first day: a new database, its data, and the companies outside connected. */
  async function stand() {
    const db = `ofstand_${randomBytes(4).toString('hex')}`, url = new URL(v['pg-admin-url']); url.pathname = `/${db}`;
    const made = spawnSync('psql', [v['pg-admin-url'], '-v', 'ON_ERROR_STOP=1', '-qc', `CREATE DATABASE ${db}`], { encoding: 'utf8' }); if (made.status !== 0) throw new Error(made.stderr);
    const outside = await world(wport), base = `http://127.0.0.1:${shown}`;
    const env = { PATH: process.env.PATH, HOME: '/nonexistent', NEXT_TELEMETRY_DISABLED: '1', ...(process.env.NODE_PATH ? { NODE_PATH: process.env.NODE_PATH } : {}), DATABASE_URL: url.href, ADMIN_KEY: 'dev-admin-key', BASE_URL: base, PUBLIC_URL: base, NODE_ENV: 'production', PORT: String(shown), COOKIE_SECURE: 'false', ...outside.env };
    const app = spawn('npm', ['start', '--', '-p', String(shown)], { cwd: project, detached: true, env, stdio: 'ignore' });
    const stop = () => { try { process.kill(-app.pid); } catch { /* it had already ended */ } outside.stop(); };
    let up = false; for (let i = 0; i < 90 && !up; i++) { up = await fetch(`${base}/`).then((r) => r.status < 500, () => false); if (!up) await new Promise((go) => { setTimeout(go, 500); }); }
    if (!up || spawnSync('npm', ['run', 'seed'], { cwd: project, env, encoding: 'utf8', timeout: 600000 }).status !== 0) { stop(); throw new Error('the application that the gate took does not start with its data to be tried'); }
    return { base, db: url.href, stop };
  }

  /** Somebody who cannot see how it is made tries each thing, and what they answer is all that is known of it. */
  async function examine(name, some, order) {
    const dir = path.join(out, 'exam', name), desk = path.join(out, 'desks', name), numbers = some.map((p) => Number(p.n));
    if (!fs.existsSync(path.join(dir, 'session.json'))) {
      const at = await stand();
      try {
        fs.rmSync(desk, { recursive: true, force: true }); fs.mkdirSync(desk, { recursive: true });
        const plan = fs.existsSync(path.join(project, 'PLAN.md')) ? fs.readFileSync(path.join(project, 'PLAN.md'), 'utf8') : '', api = path.join(project, 'API.md');
        fs.writeFileSync(path.join(desk, 'THINGS.md'), thingsOf(some.map(({ why, ...p }) => p), order));
        fs.writeFileSync(path.join(desk, 'API.md'), fs.existsSync(api) ? there(fs.readFileSync(api, 'utf8')) : 'The application says nothing of how its server is called.\n');
        fs.writeFileSync(path.join(desk, 'HOW.md'), `# Where it is and how one goes in\n\nThe application is at ${at.base}. Its sample data is already in, and nobody has used it.\n\nWhat follows is what it says of itself about who its people are and how each one goes in.\n\n${there(howOf(plan)) || 'It says nothing about it.'}\n\n- Its database: \`psql ${at.db}\`.\n- What it sends outside (SMS, WhatsApp) arrives here, newest first: \`curl 'http://127.0.0.1:${wport}/?to=PHONE'\`. If nothing arrives there, it sent nothing.\n- The charges that it asked a payment company for: \`curl http://127.0.0.1:${wport}/charges\`.\n`);
        session(dir, read('examine'), desk, { hide: [built, ...v.hide.split(',').filter(Boolean)].join(','), cap: 0.5, minutes: 45 });
      } finally { at.stop(); }
    } else session(dir, '', desk);
    const file = path.join(dir, 'project', 'VERDICTS.json'), said = verdictsOf(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '', numbers);
    const peeked = (fs.readFileSync(path.join(dir, 'transcript.jsonl'), 'utf8').match(new RegExp(built.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length;
    console.log(`${name}: ${numbers.length} things, ${[...said.values()].filter((x) => x.answer === 'yes').length} yes, ${[...said.values()].filter((x) => x.answer === 'no').length} no, ${[...said.values()].filter((x) => x.answer === 'cannot').length} cannot, ${numbers.length - said.size} not answered${peeked ? `, and it named the folder where it is built ${peeked} times` : ''}`);
    return said;
  }

  const lists = v.things.split(',').map((f) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'))), state = new Map();
  const keep = () => fs.writeFileSync(path.join(out, 'held.json'), JSON.stringify(lists.flatMap((l) => l.promises).map(({ n, who, does, sees }) => ({ n, who, does, sees, ...(state.get(Number(n)) ?? { answer: 'not reached' }) })), null, 1));
  const count = (a) => [...state.values()].filter((x) => x.answer === a).length;
  const ended = () => `JUDGE-DONE ${project}: ${done.length} sessions, ${total('minutes').toFixed(0)} min, $${total('costUsd').toFixed(2)}; ${lists.reduce((a, l) => a + l.promises.length, 0)} things: ${count('yes')} yes, ${count('no')} no, ${count('cannot')} cannot, ${count('not answered')} not answered, ${count('not taken')} not taken${count('left') ? `, ${count('left')} left by their builder` : ''}${count('not looked at') ? `, ${count('not looked at')} not looked at` : ''}`;
  try {
    // What a builder says that it left, and what the gate did not take, is given again at the end as heaps of their own (--again 0: it is not). Until 2027-01-01 it was not:
    // the request told a builder that somebody else would go on with the rest and nobody did, and 18 of 79 things of an order and 8 of the 10 gravest things of a round were never built (E92, E94).
    // Since 2027-01-02 it is given again while a deal still builds something, and at most --again times: 4 of 28 builders stopped after their first summary with 8 to 10 of their 10 things not begun, and one more deal was not enough (E96).
    const heaps = inTurn(lists, Number(v.heap)), rest = [], most = v.judge === 'no' ? Number(v.again) : 0, once = most > 0; let round = 0, dealt = 0;
    for (let i = 0; i < heaps.length; i++) {
      const heap = heaps[i];
      // After the last heap of a deal, what was left is dealt out again; when a whole deal builds nothing of what it was given, what is left stays so.
      const more = (at) => {
        if (!once || at !== heaps.length - 1 || !rest.length) return;
        if (!dealtAgain(round, most, dealt, rest.length)) { console.log(`again: ${rest.length} things are left after ${round} more deals${round < most ? ', the last of which built none of what it was given' : ''}, and they are not dealt any more`); return; }
        round++; dealt = rest.length;
        heaps.push(...heapsOf(rest.splice(0), Number(v.heap)).map((some, k) => ({ name: `again${round > 1 ? round : ''}-${k + 1}`, some: some.map((x) => x.p), order: some.flatMap((x) => x.order).filter((o, j, all) => all.findIndex((y) => y.line === o.line) === j), again: round })));
      };
      const before = project, file = path.join(out, `h${heap.name}.THINGS.md`), mark = (said, round) => { for (const p of heap.some) if (said.has(Number(p.n)) || round === 1) state.set(Number(p.n), { ...(said.get(Number(p.n)) ?? { answer: 'not answered' }), heap: heap.name, round }); keep(); };
      fs.writeFileSync(file, thingsOf(heap.some, heap.order));
      try { await build(`h${heap.name}`, read(v.request ?? (v.judge === 'no' ? 'heap' : 'judged')), `THINGS.md=${file},${WORLD}`); } catch (e) {
        if (!/the gate stays closed/.test(e.message)) throw e;
        // What a session leaves broken after two mends is not taken: it goes on from what there was, and those things are said to be not taken.
        project = before; for (const p of heap.some) state.set(Number(p.n), { answer: 'not taken', heap: heap.name }); keep(); console.log(`h${heap.name}: the gate did not open, and it goes on from what there was`);
        if (once) rest.push(...heap.some.map((p) => ({ p, order: heap.order }))); more(i); continue;
      }
      // Without a judge (--judge no) the heap is built, the gate looks, and nobody tries the things: it is the version that the judge is compared with.
      if (v.judge === 'no') {
        const told = path.join(project, 'DONE.md'), left = undoneOf(fs.existsSync(told) ? fs.readFileSync(told, 'utf8') : '', heap.some.map((p) => Number(p.n)));
        for (const p of heap.some) state.set(Number(p.n), { answer: left.has(Number(p.n)) ? 'left' : 'not looked at', heap: heap.name }); keep();
        console.log(`h${heap.name}: ${heap.some.length} things, ${heap.some.length - left.size} built and not looked at${left.size ? `, ${left.size} that its builder says it left (${[...left.keys()].join(', ')})` : ''}`);
        if (once) rest.push(...heap.some.filter((p) => left.has(Number(p.n))).map((p) => ({ p: { ...p, ...(left.get(Number(p.n)) ? { undone: left.get(Number(p.n)) } : {}) }, order: heap.order })));
        more(i); continue;
      }
      let first = await examine(`h${heap.name}-try-1`, heap.some, heap.order);
      // What was left without an answer is asked once more. Until 2026-12-31 it was not: a session answered one thing of ten and ended, and nine were built and never looked at (E88).
      const silent = heap.some.filter((p) => !first.has(Number(p.n)));
      if (silent.length) first = new Map([...first, ...await examine(`h${heap.name}-try-1-again`, silent, heap.order)]);
      mark(first, 1);
      // What was answered no goes back once (--back 0: it does not, and the money goes to the next heap. In E88 a correction turned 11 no of 37).
      const noes = Number(v.back) > 0 ? heap.some.filter((p) => first.get(Number(p.n))?.answer === 'no') : [];
      if (noes.length) {
        const taken = project, said = path.join(out, `h${heap.name}.NOES.md`);
        fs.writeFileSync(said, `# What was answered no\n\n${noes.map((p) => `## ${p.n}\n\n**${p.who}**: ${p.does}\n\nThen: ${p.sees}\n\n**What the one who tried it says:** ${first.get(Number(p.n)).saw}`).join('\n\n')}\n`);
        try { await build(`h${heap.name}-no`, read('judged-no'), `THINGS.md=${file},NOES.md=${said},${WORLD}`); mark(await examine(`h${heap.name}-try-2`, noes, heap.order), 2); } catch (e) {
          if (!/the gate stays closed/.test(e.message)) throw e;
          project = taken; console.log(`h${heap.name}-no: the gate did not open, and what was corrected is not taken`);
        }
      }
      console.log(`h${heap.name}: ${heap.some.length} things, ${heap.some.filter((p) => state.get(Number(p.n))?.answer === 'yes').length} yes`);
    }
  } catch (e) { if (!/the limit of .* dollars is spent/.test(e.message)) { console.log(ended()); throw e; } console.log(e.message); }
  keep(); console.log(ended());
}
