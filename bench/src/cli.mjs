#!/usr/bin/env node
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from './util.mjs';
import { listStacks } from './workspace.mjs';

const HELP = `openfabric-bench

Usage:
  node src/cli.mjs validate-gold [--stacks a,b] [--task checkout|extended|brief|booking|giftcards|dispatch] [--runtime docker|native] [--pg-admin-url URL]
  node src/cli.mjs run --model NAME [--base-url URL] [--api-key KEY] [--stacks a,b] [--arms a,b] [--slots a,b]
                       [--runs N] [--budget N] [--temperature T] [--max-tokens N]
                       [--runtime docker|native] [--pg-admin-url URL] [--out DIR] [--label TEXT]
  node src/cli.mjs run --solver claude-code|codex --model NAME --task extended --stacks nextjs --arms workshop,line
                       --budget 1 --runtime native --pg-admin-url URL [--max-cost-usd N] [--timeout-min N]
                       [--catalog sqlite|engram] [--out DIR]
  node src/cli.mjs report DIR
  node src/cli.mjs selftest [--stacks a,b] [--runtime docker|native] [--pg-admin-url URL]

Stacks: ${'%STACKS%'}
Arms:   bare, docs, tests, of-spec, of-code (all by default; tests is the control for the piece)
        of-code runs only where the stack has a code piece (nextjs)
        kit-bare, kit-tests: the reference service is installed and the model fills one slot per run.
        Not run by default. Each expands to one arm per slot (kit-tests.discount, ...); --slots a,b
        limits the slots. Slots are listed under "kit" in the stack's stack.json. A slot that no
        selected stack has is an error, and so is --slots without kit-bare or kit-tests.
        workshop, checklist, line: for coding agents. checklist adds the list of risks that the checkout piece covers,
        as text. line adds a local catalog of verified pieces, kept in a SQLite file or in Engram (--catalog engram;
        the binary is found in PATH or in ENGRAM_BIN). workshop-gauge and line-gauge add checks that the agent can run
        while it works; only the tasks booking, giftcards and dispatch have them. workshop-contract takes its checks
        from the rules in --contracts; workshop-mixed also takes checks-<task>-<run>.mjs from there. workshop-list adds
        one page of what usually breaks in any service. workshop-chassis starts with a sealed library of what every service needs,
        and workshop-page has the same in one page, without code. workshop-sentence has one sentence, about dates. workshop-answers, workshop-chosen and workshop-told add what the client said,
        from answers-<task>-<run>.md, chosen-<task>-<run>.md and told-<task>-<run>.md in --contracts. workshop-late
        changes the service of start-<task>-<run>/ as late-<task>-<run>.md says, both in --contracts.
Solver: who writes the code. chat (default) is any OpenAI-compatible server, local or hosted. claude-code and codex are
        coding agents: they run on Linux only, in a sandbox that hides this repository, and accept only those arms.
`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    stacks: { type: 'string' },
    arms: { type: 'string' },
    slots: { type: 'string' },
    solver: { type: 'string', default: 'chat' },
    task: { type: 'string', default: 'checkout' },
    catalog: { type: 'string', default: 'sqlite' },
    contracts: { type: 'string' },
    'max-cost-usd': { type: 'string', default: '3' },
    'timeout-min': { type: 'string', default: '45' },
    runs: { type: 'string', default: '5' },
    budget: { type: 'string', default: '8' },
    model: { type: 'string' },
    'base-url': { type: 'string', default: process.env.OF_BASE_URL || 'http://localhost:12434/engines/v1' },
    'api-key': { type: 'string', default: process.env.OF_API_KEY || '' },
    temperature: { type: 'string', default: '0.2' },
    'max-tokens': { type: 'string', default: '8192' },
    runtime: { type: 'string', default: 'docker' },
    'pg-admin-url': { type: 'string', default: process.env.OF_PG_ADMIN_URL },
    out: { type: 'string' },
    label: { type: 'string', default: '' },
    help: { type: 'boolean', short: 'h' },
  },
});

const cmd = positionals[0];
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const stacks = values.stacks ? values.stacks.split(',').map((s) => s.trim()) : listStacks();

if (!cmd || values.help) {
  console.log(HELP.replace('%STACKS%', listStacks().join(', ')));
  process.exit(0);
}

try {
if (cmd === 'validate-gold') {
  const { validateGold } = await import('./gold.mjs');
  const { loadTask } = await import('./tasks.mjs');
  const ok = await validateGold({
    stacks,
    task: loadTask(values.task),
    runtime: values.runtime,
    pgAdminUrl: values['pg-admin-url'],
    outDir: values.out || path.join(ROOT, 'results', `gold-${stamp}`),
  });
  process.exit(ok ? 0 : 1);
} else if (cmd === 'run' || cmd === 'selftest') {
  const { runMatrix } = await import('./matrix.mjs');
  await runMatrix({ cmd, values, stacks, stamp });
} else if (cmd === 'report') {
  const { writeReport } = await import('./report.mjs');
  const dir = positionals[1];
  if (!dir) throw new Error('usage: report DIR');
  const file = writeReport(path.resolve(dir));
  console.log(`report written to ${file}`);
} else {
  console.error(`unknown command "${cmd}"\n`);
  console.log(HELP.replace('%STACKS%', listStacks().join(', ')));
  process.exit(2);
}
} catch (e) {
  console.error(`\nError: ${e.message}`);
  process.exit(1);
}
