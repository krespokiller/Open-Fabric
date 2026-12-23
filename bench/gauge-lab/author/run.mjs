// E19, stage 1: a coding agent writes the gauge of a service from the brief alone, before the service exists.
//   node author/run.mjs --arms free,contract --briefs booking,giftcards,dispatch --runs 1 --out ../results/E19-x [--model haiku]
// Arm `free` writes HTTP checks by hand. Arm `contract` writes the rules, and the kit makes the checks. Same agent, same brief, same
// sandbox as in the bench: this repository cannot be seen from inside. It costs money.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { claudeCode } from '../../src/solvers/claude-code.mjs';
import { runSandboxed } from '../../src/solvers/sandbox.mjs';
import { ROOT } from '../../src/util.mjs';

const { values: v } = parseArgs({ options: { arms: { type: 'string', default: 'free,contract' }, briefs: { type: 'string', default: 'booking,giftcards,dispatch' }, runs: { type: 'string', default: '1' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, cost: { type: 'string', default: '1' } } });
const LAB = path.join(ROOT, 'gauge-lab');
const FILE = { free: 'checks.mjs', contract: 'contract.mjs' };
const KIT = ['model', 'mutants', 'plan', 'service', 'check', 'cli'];

function prompt(arm, brief) {
  const guide = fs.readFileSync(arm === 'contract' ? path.join(LAB, 'kit', 'GUIDE.md') : path.join(LAB, 'author', 'free-guide.md'), 'utf8');
  return `A team is about to build the service of the brief below. Before they start, write ${FILE[arm]}, from which the finished service will be checked. The service does not exist yet, so there is nothing to run it against: work from the brief. Nobody can answer questions. The guide says how to write it, and its files are in this folder.

Work until the file is complete and the command that reads it has no complaints that you can correct. Then stop.

<guide>
${guide}
</guide>

<brief>
${fs.readFileSync(path.join(ROOT, 'task', `${brief}.md`), 'utf8')}
</brief>
`;
}

function install(dir, arm) {
  fs.mkdirSync(path.join(dir, 'kit'));
  const command = (name, line) => fs.writeFileSync(path.join(dir, name), `#!/bin/sh\ncd "$(dirname "$0")" && exec node --no-warnings ${line} "$@"\n`, { mode: 0o755 });
  if (arm === 'contract') {
    for (const f of KIT) fs.copyFileSync(path.join(LAB, 'kit', `${f}.mjs`), path.join(dir, 'kit', `${f}.mjs`));
    command('contract', 'kit/cli.mjs');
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
    install(dir, arm);
    const text = prompt(arm, brief);
    const env = Object.fromEntries([...claudeCode.hostEnv, 'HOME', 'LANG', 'PATH', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'].filter((n) => process.env[n]).map((n) => [n, process.env[n]]));
    const r = await runSandboxed(claudeCode.command({ model: v.model, maxCostUsd: Number(v.cost) }), { cwd: dir, env, input: text, timeoutMs: 30 * 60_000, hide: [path.dirname(ROOT), path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.codex', 'sessions')] });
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
