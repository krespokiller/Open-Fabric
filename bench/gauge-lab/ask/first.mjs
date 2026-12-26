// E31: does a first version bring out what the questions did not? Prints counts only, never a rule nor the words of the client.
//   node gauge-lab/ask/first.mjs start   --built DIR --answers DIR --briefs ... --out OUT     the services, and the text that asks for screens
//   node gauge-lab/ask/first.mjs more    ...                                                  20 questions more, chosen, and their answers
//   node gauge-lab/ask/first.mjs told    ...                                                  a page about each service, and what the client says
//   node gauge-lab/ask/first.mjs used    ... --screens DIR --pg-admin-url URL                 the client in a browser. It uses port 8080
//   node gauge-lab/ask/first.mjs again   ...                                                  the control: the client is asked again, with nothing in front (`again`)
//                                                                                           or with what they had said (`reread`)
//   node gauge-lab/ask/first.mjs files   ...                                                  the files of --contracts for the changes, one folder per arm
//   node gauge-lab/ask/first.mjs score   ... --screens DIR --more DIR --told DIR --used DIR [--csv FILE]
// DIR may contain the word BRIEF. Everything that is made goes under OUT: say/ has the sessions, and more/, told/, used/ and screens/ are
// for --contracts. A run is the service of `workshop-chosen` of E23 with that number; runs 1 and 2 had the same answers, and 3 and 4 too.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { claudeCode } from '../../src/solvers/claude-code.mjs';
import { repoFolders } from '../../src/solvers/agent.mjs';
import { runSandboxed } from '../../src/solvers/sandbox.mjs';
import { copyDir } from '../../src/util.mjs';
import { briefText } from '../briefs.mjs';
import { HELP, startBrowser } from './browser.mjs';
import { inTurns, lines } from './lists.mjs';
import { met } from './met.mjs';
import { noStamp } from './nudge.mjs';
import { numbers } from './pools.mjs';

const HERE = import.meta.dirname; const read = (f) => fs.readFileSync(f, 'utf8'); const json = (f) => JSON.parse(read(f)); const has = (f) => fs.existsSync(f);
const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const RUNS = [1, 2, 3, 4]; const groupOf = (run) => (run <= 2 ? 1 : 3); const MOST = 20;
export const items = (text) => lines(text.replace(/^\s*[-*]\s+/gm, () => '0. '));
const list = (qs) => `${qs.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`;

export const SCREENS = `The service works, and other programs use its API: what each call does and answers must stay exactly as it is. What is missing are screens. Add them, so that the people of this business can use the service in a browser, starting at \`/\`.

- Whatever the API lets somebody do can be done from the screens by whoever does it in the business: the customers, the staff and whoever runs it. The first screen lets a person choose who they are.
- This copy is for trying, so nobody types a key or a password: when a call needs the key of the administrator, the server side of the screens adds it from \`ADMIN_KEY\`, and it never reaches the browser.
- The database starts empty. The screens can fill in everything that the API lets one create.
- Plain words for people who know the business and nothing about computers: no names of fields, no codes, no JSON. When the service refuses something, the screen says why. When something works, the screen shows what changed.
- The screens only show and ask what the service does. If the service has no rule about something, do not add it to the screens and do not mention it.
- Ordinary forms, buttons, links and tables. Nothing from the internet: no fonts, no images, no libraries.

Try each screen with real requests before you finish.`;
const OWNER = (b) => `You own and run the business described below. The text is what you know about it: how it works, down to its last rule. It was written for programmers, but you are not one: you speak of customers, days and money, never of calls or fields.

<business>
${read(path.join(HERE, b, 'full.md')).trim()}
</business>`;
const SAY = `The team that built it will change whatever you say, and only that, so say each thing completely, with its figures and its exceptions, as you know it from your business. Do not talk about how it looks nor about computers.`;
const ASK = (brief, answers) => `A team is about to build the service of the brief below. The client has already answered the questions that follow the brief. Before the team starts, write questions.md: more questions for the client about what the brief and those answers still leave open. The client knows the business and will answer each one, and the team will build from the brief and all the answers. The service does not exist yet, so work from the text.

Ask about the rules of the business: any case where two careful builders could do something different and the client would care. Do not ask what the brief or an answer already says, nor about the technology.

Go through the brief sentence by sentence and call by call before you write. Write one question per line, numbered, the most important first, ${MOST} at most, and nothing else in the file. Then read the brief and the answers once more, correct the list, and stop.

<brief>
${brief}
</brief>

<answers>
${answers}
</answers>
`;
const PICK = (brief, answers) => `A team is about to build the service of the brief below. The client has already answered the questions that follow the brief. pool.md, in this folder, has more questions that several people wrote for the client, numbered. The client will answer only 20 of them. Choose which.

If nobody asks, the builder decides alone, quickly, and does the simple and usual thing. An answer is worth something only when it changes what the builder would have done. So a question that sounds important is worth nothing if the client will almost surely say "yes, the usual", or if an answer already settles it.

First write notes.md, a table for yourself with every question of the pool: its number, what the builder would do without asking, what else the client of a real business of this kind could want, and how likely that is, from 0 to 100. Say too which questions ask about the same thing: only one of them can be chosen, the one whose answer would tell the most.

Then write chosen.md: the numbers of the 20 questions, one per line, the most useful first, and nothing else. Do not rewrite the questions. Check that there are 20 different numbers and that no two ask about the same thing, and stop.

<brief>
${brief}
</brief>

<answers>
${answers}
</answers>
`;
const ANSWER = (b) => `${OWNER(b)}

A team is about to build a service for your business and asks you the questions of questions.md, in this folder. Answer each one from what you know: exactly what it asks, completely, with its figures and its exceptions, and nothing that it does not ask. If your business has no rule about it, say that you have none.

Write answers.md: every question copied as it is, with its number, and under it a line that starts with "Answer:". Nothing else in the file. Check that no question is left out, and stop.
`;
const TELL = `The folder service has the code of a service that a team built for a client. The client owns the business, does not read code, and wants to know what they were given. Write page.md: what the service does, told to them.

Read the code of every call. Tell what really happens, as the code does it, and not what one would expect: who can do each thing and who cannot, how much, how many, when and until when, what happens the second time, what else changes with it, how each figure is worked out, and what is shown to whom. Where the service sets no limit or makes no difference, say that too: the client may not know that it had to be said.

Plain words and short sentences, in the order in which things happen in the business, under a few headings. No code, no names of fields, no technology. One page: 800 words at most. Do not judge, do not advise and do not ask. Then check each sentence against the code, correct the page, and stop.
`;
const READ = (b) => `${OWNER(b)}

A team has built a first version of a service for your business. page.md, in this folder, says what it does. Read it slowly, as the owner, and compare it with how your business works.

Write changes.md: what is not right for your business and what is missing. One per line, numbered, and nothing else in the file. ${SAY} If everything is right, write only "Nothing." Then stop.
`;
const AGAIN = (b, before) => `${OWNER(b)}

A team has built a first version of a service for your business, from what you told them. ${before ? 'told.md, in this folder, is what you told them before they started. Read it slowly, as the owner, and compare it with how your business works.' : 'Think slowly, as the owner, about how your business works and about what a team that only knows what you told them can have got wrong or left out.'}

Write changes.md: what is not right for your business and what is missing. One per line, numbered, and nothing else in the file. ${SAY} If everything is right, write only "Nothing." Then stop.
`;
const USE = (b) => `${OWNER(b)}

A team has built a first version of a service for your business. It is running, empty, and you have it in front of you in a browser. You use it with the command \`browser\`:

${HELP}

Each command shows the page as text, with a number in front of each thing that can be pressed or filled in.

Use it as in the ordinary days of your business. Put in what your business has, and then do what your customers, your staff and you do, from the first thing to the last, with the usual cases and with the ones that turn up now and then. Look each time at what the service does and shows, and compare it with how your business works.

Write changes.md: what is not right for your business and what is missing. One per line, numbered, and nothing else in the file. Say only what you have seen while using it. ${SAY} Write each one down as soon as you see it, so that nothing is lost if your time ends. If everything is right, write only "Nothing." When you have been through the days of your business, stop.
`;

// One session of an agent in an empty folder, with the files that it is given. It runs no commands, except the client in the browser, that
// has only that one: nobody starts a service on the port of another campaign, nor calls the API behind the screens.
// What it leaves is kept, and it is not repeated.
async function session({ out, text, file, give = () => {}, only = 'Read,Write,Edit,Glob,Grep', cost, tools = null }) {
  if (has(path.join(out, 'metrics.json'))) return json(path.join(out, 'metrics.json'));
  const dir = fs.mkdtempSync('/var/tmp/first-');
  try {
    give(dir);
    const env = Object.fromEntries([...claudeCode.hostEnv, 'HOME', 'LANG', 'PATH', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'].filter((n) => process.env[n]).map((n) => [n, process.env[n]]));
    if (tools) env.PATH = `${path.join(dir, tools)}:${env.PATH}`;
    const argv = claudeCode.command({ model: 'haiku', maxCostUsd: cost }); argv[argv.indexOf('--tools') + 1] = only.replace(/\(.*?\)/g, ''); argv[argv.indexOf('--allowedTools') + 1] = only;
    const r = await runSandboxed(argv, { cwd: dir, env, input: text, timeoutMs: 40 * 60_000, hide: [...repoFolders(), path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.codex', 'sessions')] });
    const events = r.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); const res = claudeCode.readResult(events);
    const wrong = path.join(dir, 'service', file); if (!has(path.join(dir, file)) && has(wrong)) fs.copyFileSync(wrong, path.join(dir, file)); // written next to the code that it read, as an author of E23 did
    const made = has(path.join(dir, file)); put(path.join(out, 'transcript.json'), JSON.stringify({ prompt: text, events })); if (made) fs.copyFileSync(path.join(dir, file), path.join(out, file));
    const m = { made, seconds: Math.round(r.ms / 1000), timedOut: r.timedOut, ended: res?.finishReason ?? 'timeout', costUsd: res?.costUsd ?? null, turns: res?.turns ?? null, models: res?.models ?? [], commands: claudeCode.toolInputs(events).length };
    put(path.join(out, 'metrics.json'), JSON.stringify(m, null, 1)); return m;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const show = (name, m, n) => console.log(`${name}: ${m.made ? `${n} lines` : 'NO FILE'} | ${m.ended} | $${m.costUsd?.toFixed(3)} | ${m.seconds} s | ${m.turns} turns`);

async function main() {
  const { values: v, positionals: [step] } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['built', 'answers', 'briefs', 'out', 'screens', 'more', 'told', 'used', 'again', 'reread', 'csv', 'pg-admin-url', 'runs'].map((k) => [k, { type: 'string' }])) });
  const briefs = v.briefs.split(','); const runs = v.runs ? v.runs.split(',').map(Number) : RUNS; const groups = [...new Set(runs.map(groupOf))];
  const runOf = (d, b, arm, run) => path.join(d.replaceAll('BRIEF', b), 'runs', `nextjs__${arm}__${run}`); const built = (b, run) => runOf(v.built, b, 'workshop-chosen', run);
  const answersOf = (b, run) => read(path.join(v.answers, `chosen-${b}-${run}.md`)).trim(); const said = (...p) => path.join(v.out, 'say', p.join('-'));
  const noBuilds = (f) => noStamp(f) && !/\/(node_modules|\.next|\.git|\.claude)$/.test(f);
  for (const b of briefs) {
    if (step === 'start') {
      for (const run of runs) for (const arm of ['screens', 'more', 'told', 'used']) fs.cpSync(path.join(built(b, run), 'workspace'), path.join(v.out, arm, `start-${b}-${run}`), { recursive: true, filter: noBuilds });
      for (const run of runs) put(path.join(v.out, 'screens', `late-${b}-${run}.md`), `## Before the service was built\n\nThe client answered these questions, and the service was built with the answers.\n\n${answersOf(b, run)}\n\n## Now\n\n${SCREENS}\n`);
      console.log(b, runs.length, 'services');
    }
    if (step === 'more') for (const g of groups) {
      const brief = briefText(b); const answers = answersOf(b, g);
      if (answersOf(b, g + 1) !== answers) throw new Error(`${b}: runs ${g} and ${g + 1} do not have the same answers`);
      await Promise.all([1, 2, 3].map(async (n) => { const out = said('ask', b, g, n); show(`ask ${b} ${g} ${n}`, await session({ out, text: ASK(brief, answers), file: 'questions.md', cost: 0.5 }), has(path.join(out, 'questions.md')) ? lines(read(path.join(out, 'questions.md'))).length : 0); }));
      const pool = inTurns([1, 2, 3].map((n) => { const f = path.join(said('ask', b, g, n), 'questions.md'); return has(f) ? lines(read(f)) : []; }), 1000);
      const pick = said('pick', b, g); const p = await session({ out: pick, text: PICK(brief, answers), file: 'chosen.md', cost: 0.5, give: (d) => put(path.join(d, 'pool.md'), list(pool)) });
      const chosen = p.made ? numbers(read(path.join(pick, 'chosen.md')), pool.length).map((n) => pool[n - 1]) : []; show(`pick ${b} ${g}`, p, chosen.length); put(path.join(pick, 'questions.md'), list(chosen));
      const out = said('answer', b, g); const a = await session({ out, text: ANSWER(b), file: 'answers.md', cost: 0.5, give: (d) => put(path.join(d, 'questions.md'), list(chosen)) });
      show(`answer ${b} ${g}`, a, a.made ? read(path.join(out, 'answers.md')).split('\n').filter((l) => /^\W*Answer:/.test(l)).length : 0);
    }
    if (step === 'told') for (const run of runs) {
      const tell = said('tell', b, run); const t = await session({ out: tell, text: TELL, file: 'page.md', cost: 0.5, give: (d) => fs.cpSync(path.join(v.out, 'told', `start-${b}-${run}`), path.join(d, 'service'), { recursive: true }) });
      console.log(`tell ${b} ${run}: ${t.made ? `${read(path.join(tell, 'page.md')).split(/\s+/).length} words` : 'NO FILE'} | ${t.ended} | $${t.costUsd?.toFixed(3)} | ${t.seconds} s`); if (!t.made) continue;
      const out = said('told', b, run); const m = await session({ out, text: READ(b), file: 'changes.md', cost: 0.5, give: (d) => fs.copyFileSync(path.join(tell, 'page.md'), path.join(d, 'page.md')) });
      show(`told ${b} ${run}`, m, m.made ? items(read(path.join(out, 'changes.md'))).length : 0);
    }
    if (step === 'again') for (const run of runs) for (const arm of ['again', 'reread']) {
      const start = path.join(v.out, arm, `start-${b}-${run}`); if (!has(start)) fs.cpSync(path.join(built(b, run), 'workspace'), start, { recursive: true, filter: noBuilds });
      const out = said(arm, b, run); const m = await session({ out, text: AGAIN(b, arm === 'reread'), file: 'changes.md', cost: 0.5, give: (d) => { if (arm === 'reread') put(path.join(d, 'told.md'), `${briefText(b).trim()}\n\n## The questions that you answered\n\n${answersOf(b, run)}\n`); } });
      show(`${arm} ${b} ${run}`, m, m.made ? items(read(path.join(out, 'changes.md'))).length : 0);
    }
    if (step === 'used') {
      const [{ startApp }, { loadStack }, { startPsp }] = await Promise.all(['runner', 'workspace', 'psp'].map((f) => import(`../../src/${f}.mjs`))); const stack = loadStack('nextjs'); const localPsp = await startPsp();
      for (const run of runs) {
        const out = said('used', b, run); if (has(path.join(out, 'metrics.json'))) continue; const base = fs.mkdtempSync(path.join(os.tmpdir(), 'first-'));
        copyDir(path.join(runOf(v.screens, b, 'workshop-late', run), 'workspace'), path.join(base, 'w')); fs.rmSync(path.join(base, 'w', '.bench-install'), { force: true });
        const app = await startApp(stack, path.join(base, 'w'), { runtime: 'native', workDir: path.join(base, 'app'), pgAdminUrl: v['pg-admin-url'], localPsp });
        if (!app.ok) { console.log(`used ${b} ${run}: the service with screens does not build or start`); fs.rmSync(base, { recursive: true, force: true }); continue; }
        try { const br = await startBrowser(new URL(app.baseUrl).origin);
          try { const m = await session({ out, text: USE(b), file: 'changes.md', cost: 0.5, tools: 'tools', only: 'Bash(browser:*),Read,Write,Edit', give: (d) => { fs.mkdirSync(path.join(d, 'tools')); fs.writeFileSync(path.join(d, 'tools', 'browser'), br.command, { mode: 0o755 }); } });
            show(`used ${b} ${run}, ${br.steps()} steps in the browser`, m, m.made ? items(read(path.join(out, 'changes.md'))).length : 0); } finally { await br.stop(); }
        } finally { await app.stop(); fs.rmSync(base, { recursive: true, force: true }); }
      }
    }
    if (step === 'files') for (const run of runs) {
      const before = `## Before the service was built\n\nThe client answered these questions, and the service was built with the answers.\n\n${answersOf(b, run)}\n\n## Now\n\n`; const f = { more: path.join(said('answer', b, groupOf(run)), 'answers.md'), told: path.join(said('told', b, run), 'changes.md'), used: path.join(said('used', b, run), 'changes.md'), again: path.join(said('again', b, run), 'changes.md'), reread: path.join(said('reread', b, run), 'changes.md') };
      const intro = { more: 'The client has answered these questions too. Make the service do what the answers say.', told: 'The client says that this is not right or that it is missing. Change it.', used: 'The client says that this is not right or that it is missing. Change it.' }; intro.again = intro.reread = intro.told; const n = [];
      for (const [arm, file] of Object.entries(f)) { if (!has(path.join(v.out, arm))) continue; const text = has(file) ? read(file).trim() : ''; n.push(`${arm} ${text.split(/\s+/).length} words`); put(path.join(v.out, arm, `late-${b}-${run}.md`), `${before}${intro[arm]}\n\n${text || 'Nothing.'}\n`); }
      console.log(b, run, n.join(', '));
    }
    if (step === 'score') await score(b, runs, v, runOf, built);
  }
  if (step === 'score') total(v);
  process.exit(0);
}

const rows = ['brief,run,arm,missing before,of those met now,omitted met before,omitted met now,omitted tested,kept met before,kept met now,kept tested,tests passed before,of those lost,tests failed now,tests,dollars,minutes'];
async function score(b, runs, v, runOf, built) {
  const { tests } = await import(`./${b}/judge.mjs`); const rules = json(path.join(HERE, b, 'rules.json')).map((r) => r.id); const gone = json(path.join(HERE, b, 'sheet.json')).map((r) => r.id); const kept = rules.filter((r) => !gone.includes(r));
  const failed = (dir) => { const m = json(path.join(dir, 'metrics.json')); return [new Set(m.hidden?.length ? m.hidden.filter((t) => !t.pass).map((t) => t.id) : tests.map((t) => t.id)), m]; };
  for (const run of runs) for (const arm of ['screens', 'more', 'told', 'used', 'again', 'reread']) {
    if (!v[arm]) continue; const dir = runOf(v[arm], b, 'workshop-late', run); if (!has(path.join(dir, 'metrics.json'))) { console.log(`missing ${b} ${arm} ${run}`); continue; }
    const [was] = failed(built(b, run)); const [now, m] = failed(dir); const yes = (f, id) => { const x = met(tests, f, [id]); return x.of ? x.yes === 1 : null; }; const testable = gone.filter((id) => yes(was, id) !== null); const missing = testable.filter((id) => !yes(was, id)); const good = tests.filter((t) => !was.has(t.id));
    rows.push([b, run, arm, missing.length, missing.filter((id) => yes(now, id)).length, met(tests, was, gone).yes, met(tests, now, gone).yes, testable.length, met(tests, was, kept).yes, met(tests, now, kept).yes, met(tests, now, kept).of, good.length, good.filter((t) => now.has(t.id)).length, now.size, tests.length, m.costUsd, (m.wallMs / 60000).toFixed(1)].join(','));
  }
}
function total(v) {
  const all = rows.slice(1).map((r) => r.split(',')); const briefs = [...new Set(all.map((r) => r[0]))];
  for (const arm of ['screens', 'more', 'told', 'used', 'again', 'reread']) for (const b of [...briefs, 'ALL']) { const l = all.filter((r) => r[2] === arm && (b === 'ALL' || r[0] === b)); if (!l.length) continue; const s = (i) => l.reduce((x, r) => x + Number(r[i]), 0);
    console.log(`${arm} ${b}: ${l.length} services | missing rules recovered ${s(4)} of ${s(3)} (${(100 * s(4) / s(3)).toFixed(0)}%) | omitted met ${s(5)} -> ${s(6)} of ${s(7)} | kept ${s(8)} -> ${s(9)} of ${s(10)} | lost ${s(12)} of ${s(11)} tests that passed | whole ${l.filter((r) => r[13] === '0').length} | $${(s(15) / l.length).toFixed(3)} | ${(s(16) / l.length).toFixed(1)} min`); }
  if (v.csv) fs.writeFileSync(v.csv, `${rows.join('\n')}\n`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
