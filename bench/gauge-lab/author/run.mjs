// E19, stage 1: a coding agent writes the gauge of a service from the brief alone, before the service exists.
//   node author/run.mjs --arms free,contract --briefs booking,giftcards,dispatch --runs 1 --out ../results/E19-x [--model haiku]
// Arm `free` writes HTTP checks by hand. Arm `contract` writes the rules, and the kit makes the checks. Same agent, same brief, same
// sandbox as in the bench: this repository cannot be seen from inside. It costs money.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { claudeCode } from '../../src/solvers/claude-code.mjs';
import { runSandboxed } from '../../src/solvers/sandbox.mjs';
import { copyKit } from '../../src/gauge/install.mjs';
import { ROOT } from '../../src/util.mjs';
import { briefText } from '../briefs.mjs';

const { values: v } = parseArgs({ options: { arms: { type: 'string', default: 'free,contract' }, briefs: { type: 'string', default: 'booking,giftcards,dispatch' }, runs: { type: 'string', default: '1' }, only: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, cost: { type: 'string', default: '1' }, from: { type: 'string' }, services: { type: 'string' }, pools: { type: 'string' } } });
const LAB = path.join(ROOT, 'gauge-lab');
// In a work copy of the repository the main one is out of sight too: its history holds the exams.
const TOP = path.dirname(ROOT); const dotGit = path.join(TOP, '.git');
const HIDE = [TOP, ...(fs.existsSync(dotGit) && fs.statSync(dotGit).isFile() ? [fs.readFileSync(dotGit, 'utf8').replace(/^gitdir: /, '').split('/.git/')[0].trim()] : [])];
// E06: `ask` lists its questions for the client. `doubts` is the arm `contract`, told that the client will answer the cases it marks as open.
const FILE = { free: 'checks.mjs', contract: 'contract.mjs', pair: 'contract.mjs', ask: 'questions.md', grid: 'questions.md', code: 'questions.md', 'pick-ask': 'chosen.md', 'pick-code': 'chosen.md', 'pick-both': 'chosen.md', silent: 'statements.md', long: 'questions.md', 'pick-silent': 'chosen.md', 'pick-long': 'chosen.md', 'sift-long': 'chosen.md', 'sift-mixed': 'chosen.md', doubts: 'contract.mjs' };
const ASK = (brief, most = 20) => `A team is about to build the service of the brief below. Before they start, write questions.md: the questions for the client about what the brief leaves open. The client knows the business and will answer each one, and the team will build from the brief and the answers. The service does not exist yet, so work from the brief.

Ask about the rules of the business: any case where two careful builders could do something different and the client would care. Do not ask what the brief already says, nor about the technology.

Go through the brief sentence by sentence and call by call before you write. Write one question per line, numbered, the most important first, ${most} at most, and nothing else in the file. Then read the brief once more, correct the list, and stop.

${brief_(brief)}`;
// E23: two other ways to ask. `grid` goes through the same headings for every call. `code` reads a service that was already built from
// the brief alone (--services DIR, where DIR may contain the word BRIEF) and tells the client what it decided without asking.
const HEADINGS = ['who may do it, and who may not', 'the least and the most: amounts, sizes, lengths, how many at once or per person', 'when: how early, how late, which days or hours, how long something lasts', 'twice: the same person, thing or request again', 'two people who want the same thing', 'the state it must be in, and what happens after it is finished, cancelled or expired', 'what else changes with it: money back, charges, places that become free, other records', 'exceptions: who or what is treated differently, and special prices', 'how a figure is worked out: rounding, parts of a day or an hour, what counts', 'what is shown, to whom, and in which order'];
const GRID = (brief) => `A team is about to build the service of the brief below. Before they start, write questions.md: the questions for the client about what the brief leaves open. The client knows the business and will answer each one, and the team will build from the brief and the answers. The service does not exist yet, so work from the brief.

First write notes.md, a table for yourself. Take each call of the brief, one by one, and for each call go through these headings:

${HEADINGS.map((h) => `- ${h}`).join('\n')}

For each heading write what the brief says or, if it says nothing, what a builder would do without asking. Do not skip a heading because it looks obvious.

Then choose the questions. The best one is where the brief says nothing, a builder would do the simple thing without noticing that there was a choice, and a real business of this kind often has a rule of its own. Leave out what the brief already says, technology, and what every builder would do in the same way and any client would accept.

Write one question per line, numbered, the most useful first, 20 at most, and nothing else in questions.md. Ask one thing in each, about one exact case, in words that the client understands. Then read the brief once more, correct the list, and stop.

${brief_(brief)}`;
const CODE = (brief) => `A team built the service of the brief below without asking the client anything. Its code is in the folder service. Wherever the brief said nothing, the code decided something, often without anybody noticing. Write questions.md: the decisions that the client has to confirm or correct. The client knows the business, does not read code, and will answer each one.

Read the code call by call and compare it with the brief, sentence by sentence. Look for what the code allows and the brief never said was allowed, for what it refuses, for the limits that it has and for the ones that it does not have, for what it does the second time, at the edges of time, and after something is finished or cancelled, and for how it works out each figure.

Write one per line, numbered, 20 at most, and nothing else in the file. Each line says what the service does now in one exact case, and asks if that is right. For example: "A customer can cancel one minute before the start and gets all the money back. Is that right?" Put first the ones where a real business of this kind would most likely want something else. Leave out what the brief already says, and technology. Then read the brief once more, correct the list, and stop.

${brief_(brief)}`;
// E24: `silent` says aloud what the service will do because nobody said otherwise. `long` is its control: `ask` with as many lines.
const SILENT = (brief) => `A team is about to build the service of the brief below. Where the brief says nothing, the team will do the simplest thing and tell nobody: no limit, no exception, anybody may, nothing else changes. The service will work, and the client will find out late that a rule was missing. Write statements.md: what the service will do for that reason, said aloud, so that the client can correct it. The client knows the business and will read every line and correct the ones that are wrong. The service does not exist yet, so work from the brief.

These are not the places where the brief is unclear: somebody will ask about those. Look for the places where the brief reads complete and nobody would think of asking. Go call by call and field by field, and for each one think of the rules that real businesses of this kind often have there and that this brief does not mention. Then say what will happen without that rule.

Write one per line, numbered, 40 at most, and nothing else in the file. Each line says what the service will do in one exact case, as a plain fact, with the words "nobody has said" or similar when they help. For example, in a brief of a car park: "Nobody has said a longest stay, so a car can stay for months." Do not ask, do not propose the rule, and do not join two cases in one line. Leave out what the brief already says, and technology. Then read the brief once more, correct the list, and stop.

${brief_(brief)}`;
// E23, stage 1b: chooses 20 questions among those of a pool (--pools DIR). Runs 1 to 3 have the pool of group 123, and 4 to 6 the one of 456.
// E24: the same choice among statements.
const PICK_SILENT = (brief) => `A team is about to build the service of the brief below. pool.md, in this folder, has statements that several people wrote for the client, numbered: what the service will do because the brief says nothing. The client will read only 20 of them, and will correct the ones that are wrong. Choose which.

If the client does not correct a statement, the service will do what it says. A statement is worth something only when the client corrects it. So one that sounds important is worth nothing if the client will almost surely say "yes, that is fine".

First write notes.md, a table for yourself with every statement of the pool: its number, what the client of a real business of this kind could want instead, and how likely that is, from 0 to 100. Say too which statements are about the same thing: only one of them can be chosen, the one whose correction would tell the most.

Then write chosen.md: the numbers of the 20 statements, one per line, the most useful first, and nothing else. Do not rewrite the statements. Check that there are 20 different numbers and that no two are about the same thing, and stop.

${brief_(brief)}`;
// E24, stage 1b: groups the lines of a long pool, keeps one of each group and puts the best 60 in order.
const SIFT = (brief) => `A team is about to build the service of the brief below. pool.md, in this folder, has lines that several people wrote for the client, numbered. Some are questions. Others are statements of what the service will do because the brief says nothing, and the client corrects the ones that are wrong. There are too many, and many are about the same thing. The client will read 60 of them, from the top, and may stop before the end. Choose which, and in which order.

If the client says nothing about a point, the builder decides alone, quickly, and does the simple and usual thing. A line is worth something only when what the client says changes what the builder would have done. So a line that sounds important is worth nothing if the client will almost surely say "yes, the usual".

First write notes.md, for yourself, in two steps. Step one: go through the pool from the first line to the last and put every number in a group with the others about the same thing. Two lines are about the same thing only when one answer would settle both: a limit on how many and a limit on how long are two things. Say which line of each group would make the client tell the most. Step two: for each group, what the builder would do without asking, what else the client of a real business of this kind could want, and how likely that is, from 0 to 100.

Then write chosen.md: the numbers of 60 lines, one per line, one from each group, the most useful first, and nothing else. If there are fewer than 60 groups, add the lines that say something more about a group already chosen. Do not rewrite the lines. Check that there are 60 different numbers, and stop.

${brief_(brief)}`;
const PICK = (brief) => `A team is about to build the service of the brief below. pool.md, in this folder, has the questions that several people wrote for the client, numbered. The client will answer only 20 of them. Choose which.

If nobody asks, the builder decides alone, quickly, and does the simple and usual thing. An answer is worth something only when it changes what the builder would have done. So a question that sounds important is worth nothing if the client will almost surely say "yes, the usual".

First write notes.md, a table for yourself with every question of the pool: its number, what the builder would do without asking, what else the client of a real business of this kind could want, and how likely that is, from 0 to 100. Say too which questions ask about the same thing: only one of them can be chosen, the one whose answer would tell the most.

Then write chosen.md: the numbers of the 20 questions, one per line, the most useful first, and nothing else. Do not rewrite the questions. Check that there are 20 different numbers and that no two ask about the same thing, and stop.

${brief_(brief)}`;
const serviceOf = (brief, run) => path.join(path.resolve(v.services.replace('BRIEF', brief)), 'runs', `nextjs__workshop__${(run - 1) % 4 + 1}`, 'workspace');
// Arm `pair` starts from two contracts that arm `contract` wrote apart (runs 2n-1 and 2n of --from) and settles their differences.
const pairOf = (brief, run) => [2 * run - 1, 2 * run].map((n) => path.join(path.resolve(v.from), `${brief}__contract__${n}`, 'contract.mjs'));

const brief_ = (brief) => `<brief>\n${briefText(brief)}\n</brief>\n`;
const PAIR = (brief) => `A team is about to build the service of the brief below. Before they start, two people wrote its business rules as a contract, each one alone and from the brief only: contract.mjs and other.mjs, in this folder. The checks of the finished service will come from contract.mjs. The service does not exist yet. Nobody can answer questions.

Run \`./contract compare contract.mjs other.mjs\`. It runs each contract as a service and shows where they answer differently. Each difference is a sentence that one of the two read wrong, or something that the brief does not say. Neither author is more reliable than the other. For each difference find the sentence of the brief that decides it, and then:

- if contract.mjs is wrong, correct it;
- if other.mjs is wrong, correct that one too, so that the difference goes away and does not hide others;
- if no sentence decides it and two careful builders could do it differently, both must mark it: \`x.unsure('the question')\`, or \`any\` in a field;
- if a contract marks as open something that the brief does say, write the rule.

Repeat until there are no differences, or only ones that do not matter. Then read the brief once more, sentence by sentence, against contract.mjs: both authors may have missed the same thing. Finish with \`./contract check contract.mjs\`, correct what it shows, and stop.

<guide>
${fs.readFileSync(path.join(LAB, 'kit', 'GUIDE.md'), 'utf8')}
</guide>

${brief_(brief)}`;
function prompt(arm, brief) {
  if (arm === 'pair') return PAIR(brief);
  if (arm === 'ask') return ASK(brief);
  if (arm === 'grid') return GRID(brief);
  if (arm === 'code') return CODE(brief);
  if (arm === 'long') return ASK(brief, 40);
  if (arm === 'silent') return SILENT(brief);
  if (arm === 'pick-silent') return PICK_SILENT(brief);
  if (arm.startsWith('pick-')) return PICK(brief);
  if (arm.startsWith('sift-')) return SIFT(brief);
  const guide = fs.readFileSync(arm === 'contract' || arm === 'doubts' ? path.join(LAB, 'kit', 'GUIDE.md') : path.join(LAB, 'author', 'free-guide.md'), 'utf8');
  return `A team is about to build the service of the brief below. Before they start, write ${FILE[arm]}, from which the finished service will be checked. The service does not exist yet, so there is nothing to run it against: work from the brief. ${arm === 'doubts' ? "The client knows the business and will answer every case that the contract marks as open with x.unsure('the question'), and the team will build from the brief and the answers. So mark each case where two careful builders could do something different and the client would care, and write the question so that the client understands it." : 'Nobody can answer questions.'} The guide says how to write it, and its files are in this folder.

Work until the file is complete and the command that reads it has no complaints that you can correct. Then stop.

<guide>
${guide}
</guide>

<brief>
${briefText(brief)}
</brief>
`;
}

function install(dir, arm, brief, run) {
  if (['ask', 'grid', 'silent', 'long'].includes(arm)) return;
  if (/^(pick|sift)-/.test(arm)) { fs.copyFileSync(path.join(path.resolve(v.pools), `${brief}-${arm.slice(5)}-${run <= 3 ? '123' : '456'}.md`), path.join(dir, 'pool.md')); return; }
  if (arm === 'code') { fs.cpSync(serviceOf(brief, run), path.join(dir, 'service'), { recursive: true, filter: (f) => !/\/(node_modules|\.next|\.git|\.claude)$/.test(f) }); return; }
  fs.mkdirSync(path.join(dir, 'kit'));
  const command = (name, line) => fs.writeFileSync(path.join(dir, name), `#!/bin/sh\ncd "$(dirname "$0")" && exec node --no-warnings ${line} "$@"\n`, { mode: 0o755 });
  if (arm !== 'free') {
    if (arm === 'pair') pairOf(brief, run).forEach((f, i) => fs.copyFileSync(f, path.join(dir, ['contract.mjs', 'other.mjs'][i])));
    copyKit(path.join(dir, 'kit'));
    command('contract', 'kit/cli.mjs');
    // An author who cannot run the tool wastes the run, so the tool runs once before the author starts.
    const t = spawnSync('./contract', [], { cwd: dir, encoding: 'utf8' }); if (!t.stdout.startsWith('contract check')) throw new Error(`the kit does not run in the folder of the author: ${t.stderr}`);
  } else {
    fs.copyFileSync(path.join(ROOT, 'suites', 'lib.mjs'), path.join(dir, 'kit', 'lib.mjs'));
    fs.copyFileSync(path.join(LAB, 'author', 'list.mjs'), path.join(dir, 'kit', 'list.mjs'));
    command('checks', 'kit/list.mjs');
  }
}

const RUNS = v.only ? v.only.split(',').map(Number) : Array.from({ length: Number(v.runs) }, (_, i) => i + 1);
for (const run of RUNS) for (const brief of v.briefs.split(',')) for (const arm of v.arms.split(',')) {
  const out = path.resolve(v.out, `${brief}__${arm}__${run}`);
  if (fs.existsSync(path.join(out, 'metrics.json'))) continue;
  fs.mkdirSync(out, { recursive: true });
  const dir = fs.mkdtempSync('/var/tmp/author-');
  try {
    install(dir, arm, brief, run);
    const text = prompt(arm, brief);
    const env = Object.fromEntries([...claudeCode.hostEnv, 'HOME', 'LANG', 'PATH', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'].filter((n) => process.env[n]).map((n) => [n, process.env[n]]));
    const r = await runSandboxed(claudeCode.command({ model: v.model, maxCostUsd: Number(v.cost) }), { cwd: dir, env, input: text, timeoutMs: 30 * 60_000, hide: [...HIDE, path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.codex', 'sessions')] });
    const events = r.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const res = claudeCode.readResult(events);
    fs.writeFileSync(path.join(out, 'transcript.json'), JSON.stringify({ prompt: text, events }));
    // An author of `code` may write the file next to the code that it reads.
    if (arm === 'code' && !fs.existsSync(path.join(dir, FILE[arm])) && fs.existsSync(path.join(dir, 'service', FILE[arm]))) fs.copyFileSync(path.join(dir, 'service', FILE[arm]), path.join(dir, FILE[arm]));
    const made = fs.existsSync(path.join(dir, FILE[arm]));
    if (made) fs.copyFileSync(path.join(dir, FILE[arm]), path.join(out, FILE[arm]));
    const m = { brief, arm, run, made, lines: made ? fs.readFileSync(path.join(dir, FILE[arm]), 'utf8').split('\n').length : 0, seconds: Math.round(r.ms / 1000), timedOut: r.timedOut, costUsd: res?.costUsd ?? null, tokensIn: res?.promptTokens, tokensOut: res?.completionTokens, turns: res?.turns, models: res?.models };
    fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(m, null, 1));
    console.log(JSON.stringify(m));
  } catch (e) { console.log(`!! ${brief} ${arm} ${run}: ${e.message}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
