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

const { values: v } = parseArgs({ options: { arms: { type: 'string', default: 'free,contract' }, briefs: { type: 'string', default: 'booking,giftcards,dispatch' }, runs: { type: 'string', default: '1' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, cost: { type: 'string', default: '1' }, from: { type: 'string' } } });
const LAB = path.join(ROOT, 'gauge-lab');
// In a work copy of the repository the main one is out of sight too: its history holds the exams.
const TOP = path.dirname(ROOT); const dotGit = path.join(TOP, '.git');
const HIDE = [TOP, ...(fs.existsSync(dotGit) && fs.statSync(dotGit).isFile() ? [fs.readFileSync(dotGit, 'utf8').replace(/^gitdir: /, '').split('/.git/')[0].trim()] : [])];
// E06: `ask` lists its questions for the client. `doubts` is the arm `contract`, told that the client will answer the cases it marks as open.
const FILE = { free: 'checks.mjs', contract: 'contract.mjs', pair: 'contract.mjs', ask: 'questions.md', doubts: 'contract.mjs' };
const ASK = (brief) => `A team is about to build the service of the brief below. Before they start, write questions.md: the questions for the client about what the brief leaves open. The client knows the business and will answer each one, and the team will build from the brief and the answers. The service does not exist yet, so work from the brief.

Ask about the rules of the business: any case where two careful builders could do something different and the client would care. Do not ask what the brief already says, nor about the technology.

Go through the brief sentence by sentence and call by call before you write. Write one question per line, numbered, the most important first, 20 at most, and nothing else in the file. Then read the brief once more, correct the list, and stop.

${brief_(brief)}`;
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
  if (arm === 'ask') return;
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

for (let run = 1; run <= Number(v.runs); run++) for (const brief of v.briefs.split(',')) for (const arm of v.arms.split(',')) {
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
    const made = fs.existsSync(path.join(dir, FILE[arm]));
    if (made) fs.copyFileSync(path.join(dir, FILE[arm]), path.join(out, FILE[arm]));
    const m = { brief, arm, run, made, lines: made ? fs.readFileSync(path.join(dir, FILE[arm]), 'utf8').split('\n').length : 0, seconds: Math.round(r.ms / 1000), timedOut: r.timedOut, costUsd: res?.costUsd ?? null, tokensIn: res?.promptTokens, tokensOut: res?.completionTokens, turns: res?.turns, models: res?.models };
    fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(m, null, 1));
    console.log(JSON.stringify(m));
  } catch (e) { console.log(`!! ${brief} ${arm} ${run}: ${e.message}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
