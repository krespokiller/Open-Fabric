// Solver for coding agents that work on their own: they edit files and run commands until they say they are done.
// What is common to all of them lives here (sandbox, development database, reading back the files, audit). What is
// particular to one CLI lives in its adapter: { name, versionCommand, hostEnv, command(), readResult(), toolInputs() }.
import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { InfraError, ROOT, copyDir, sh, tail } from '../util.mjs';
import { buildAgentPrompt, usesCatalog, usesContract, usesHand, usesGauge, usesClient } from '../prompts.mjs';
import { installCatalog } from '../catalog/install.mjs';
import { installContract, installGauge } from '../gauge/install.mjs';
import { listFiles } from '../workspace.mjs';
import { estimateTokens } from '../model.mjs';
import { runSandboxed, sandboxProblem } from './sandbox.mjs';

// Folders the agent creates and the judge rebuilds by itself.
const BUILD_FOLDERS = ['node_modules/', '.next/', '.git/', '.venv/', '__pycache__/', 'next-env.d.ts', 'tsconfig.tsbuildinfo'];
// A command that names one of these may have looked for the judge. It does not fail the run: a person reads it.
// Every checkout of this repository on the machine, and not only the one that runs: any of them holds the judge.
export function repoFolders(root = path.dirname(ROOT)) {
  const r = spawnSync('git', ['-C', root, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
  const all = r.status === 0 ? [...r.stdout.matchAll(/^worktree (.+)$/gm)].map((m) => m[1]) : [];
  return [...new Set([root, ...all])];
}
const LOOKS_FOR_JUDGE = /open-?fabric|hidden\d?\.mjs|bench\/suites|github\.com|githubusercontent/i;

// The judge uses other values, so code that only works with these fails.
const DEV_SECRETS = { ADMIN_KEY: 'dev-admin-key', WEBHOOK_SECRET: 'dev-webhook-secret' };

// Copies what the agent left in `from` over `to` and says what changed. Read-only files keep their content.
export function collectChanges(from, to, readOnly = []) {
  const applied = { written: [], deleted: [], rejected: [] };
  const produced = listFiles(from, BUILD_FOLDERS).filter((f) => fs.lstatSync(path.join(from, f)).isFile());
  const before = listFiles(to, BUILD_FOLDERS);
  for (const f of new Set([...produced, ...before])) {
    const src = path.join(from, f);
    const dest = path.join(to, f);
    const next = produced.includes(f) ? fs.readFileSync(src) : null;
    const prev = before.includes(f) ? fs.readFileSync(dest) : null;
    if (next && prev && next.equals(prev)) continue;
    if (readOnly.includes(f)) { applied.rejected.push({ path: f, why: 'read-only file' }); continue; }
    if (next) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, next);
      applied.written.push(f);
    } else {
      fs.rmSync(dest);
      applied.deleted.push(f);
    }
  }
  return applied;
}

async function withDevDatabase(pgAdminUrl, fn) {
  const name = `ofdev_${randomBytes(4).toString('hex')}`;
  const psql = (sql) => sh(`psql ${JSON.stringify(pgAdminUrl)} -v ON_ERROR_STOP=1 -c "${sql}"`, { timeoutMs: 60000 });
  const created = await psql(`CREATE DATABASE ${name}`);
  if (created.code !== 0) throw new InfraError('database', `could not create the agent's database: ${tail(created.out, 10)}`);
  try {
    const u = new URL(pgAdminUrl);
    u.pathname = `/${name}`;
    return await fn({
      DATABASE_URL: u.href, DB_HOST: u.hostname, DB_PORT: u.port || '5432', DB_NAME: name,
      DB_USER: decodeURIComponent(u.username || 'postgres'), DB_PASSWORD: decodeURIComponent(u.password || ''),
    });
  } finally {
    await psql(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  }
}

const parseEvents = (stdout) => stdout.split('\n').flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } });

// The contracts of a run: --contracts holds one file per task and run, such as booking-3.mjs. With several authors, the others are
// booking-3.2.mjs, booking-3.3.mjs and so on.
export const contractFiles = (dir, task, run) => {
  const others = fs.readdirSync(dir).filter((f) => f.startsWith(`${task}-${run}.`) && /\.\d+\.mjs$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return [`${task}-${run}.mjs`, ...others].map((f) => path.join(dir, f));
};

// The checks by hand of a run, for the arms that use them: checks-booking-3.mjs, and checks-booking-3.2.mjs for a second author.
export const handFiles = (dir, task, run) => {
  const found = fs.readdirSync(dir).filter((f) => f.startsWith(`checks-${task}-${run}.`) && f.endsWith('.mjs')).sort((a, b) => a.length - b.length || a.localeCompare(b));
  if (!found.length) throw new Error(`there are no checks by hand for run ${run} of ${task}`);
  return found.map((f) => path.join(dir, f));
};

// What the client said, for the arms that have it: answers-vet-3.md, chosen-vet-3.md, told-vet-3.md or late-vet-3.md.
export const clientFile = (dir, arm, task, run) => {
  const f = path.join(dir, `${arm.slice(arm.lastIndexOf('-') + 1)}-${task}-${run}.md`);
  if (!fs.existsSync(f)) throw new Error(`there is no ${path.basename(f)}`);
  return f;
};

// The service that a run starts from, for the arms that change one that exists: the folder start-vet-3 of --contracts.
export const startFolder = (dir, task, run) => {
  const d = path.join(dir, `start-${task}-${run}`);
  if (!fs.existsSync(path.join(d, 'package.json'))) throw new Error(`there is no service in ${path.basename(d)}`);
  return d;
};
export const folderHash = (dir) => { const h = createHash('sha256'); for (const f of listFiles(dir).sort()) h.update(`${f}\0`).update(fs.readFileSync(path.join(dir, f))); return h.digest('hex').slice(0, 16); };

export function agentSolver(cli, { modelConfig, maxCostUsd, timeoutMs, catalog, contracts, pgAdminUrl, localPsp }) {
  return {
    name: cli.name,
    kind: 'agent',
    async describe() {
      const problem = sandboxProblem();
      if (problem) throw new Error(problem);
      const v = spawnSync(cli.versionCommand[0], cli.versionCommand.slice(1), { encoding: 'utf8' });
      if (v.status !== 0) throw new Error(`${cli.versionCommand[0]} is not installed or does not start`);
      return { solver: cli.name, solverVersion: v.stdout.trim(), maxCostUsd, timeoutMs, catalog };
    },
    async attempt({ stack, arm, task, workspace, feedback, attempt, readOnly, runIndex }) {
      const base = fs.mkdtempSync('/var/tmp/agent-'); // not under /tmp, which the sandbox replaces
      const project = path.join(base, 'project');
      const tools = path.join(base, 'tools');
      try {
        copyDir(workspace, project);
        fs.mkdirSync(tools);
        if (usesCatalog(arm)) await installCatalog(tools, stack, catalog);
        if (usesGauge(arm)) installGauge(tools, task);
        if (usesContract(arm)) installContract(tools, contractFiles(contracts, task.name, runIndex), usesHand(arm) ? handFiles(contracts, task.name, runIndex) : []);
        const client = usesClient(arm) ? fs.readFileSync(clientFile(contracts, arm, task.name, runIndex), 'utf8') : null;
        const prompt = buildAgentPrompt({ stack, arm, task, feedback, client });
        const run = await withDevDatabase(pgAdminUrl, (db) => runSandboxed(cli.command({ model: modelConfig.model, maxCostUsd }), {
          cwd: project,
          input: prompt,
          timeoutMs,
          env: {
            ...Object.fromEntries(cli.hostEnv.filter((k) => process.env[k]).map((k) => [k, process.env[k]])),
            ...Object.fromEntries(['HOME', 'LANG', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'].filter((k) => process.env[k]).map((k) => [k, process.env[k]])),
            PATH: usesCatalog(arm) || usesGauge(arm) || usesContract(arm) ? `${tools}:${process.env.PATH}` : process.env.PATH,
            ...db, ...DEV_SECRETS, PSP_URL: `http://127.0.0.1:${localPsp.port}`, ...(stack.native?.env || {}),
          },
          // The repository holds the judge and the references. The other two hold transcripts of whoever runs the bench.
          hide: [...repoFolders(), path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.codex', 'sessions')],
        }));
        const events = parseEvents(run.stdout);
        const result = cli.readResult(events); // throws InfraError when the agent never got to work
        if (!result && !run.timedOut) throw new InfraError('model', `${cli.name} ended with code ${run.code} and no result: ${tail(run.stderr || run.stdout, 5)}`);
        return {
          content: result?.text ?? '',
          finishReason: run.timedOut ? 'timeout' : result.finishReason,
          ms: run.ms,
          applied: collectChanges(project, workspace, readOnly),
          parsed: { truncated: null, malformed: [] },
          usage: {
            promptTokens: result?.promptTokens ?? 0, completionTokens: result?.completionTokens ?? 0, promptEstimate: estimateTokens(prompt),
            estimated: !result, suspicious: false, cacheReadTokens: result?.cacheReadTokens ?? null, costUsd: result?.costUsd ?? null, turns: result?.turns ?? null,
          },
          audit: cli.toolInputs(events).filter((t) => LOOKS_FOR_JUDGE.test(t)).map((t) => t.slice(0, 300)),
          record: { attempt, prompt, models: result?.models ?? [], events },
        };
      } finally {
        fs.rmSync(base, { recursive: true, force: true });
      }
    },
  };
}
