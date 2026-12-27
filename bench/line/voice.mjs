// A model that only talks: no tools, no files. talk.mjs and review.mjs use it for both sides of a conversation.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { repoFolders } from '../src/solvers/agent.mjs';
import { claudeCode as cli } from '../src/solvers/claude-code.mjs';
import { runSandboxed } from '../src/solvers/sandbox.mjs';

// A model that plays the client can forget its part in a long talk and answer as an assistant, or speak of its notes. That turn is asked again,
// and a talk where it happens three times in a row is worth nothing.
export const LEFT = /\b(I'?m|I am) (Claude|an AI|an assistant|ready to)\b|as an AI|soy (Claude|una IA|un asistente)|mis (notas|instrucciones)|el cliente (dice|sabe|quiere)|working directory|what would you like me to|how can I help|(don't|do not) see (a|any|the) (task|request|question)|\b(my|the) notes\b|my (role|instructions|profile)\b|the (client|user) (is|would|says|knows)/i;

const env = Object.fromEntries(['PATH', 'HOME', 'LANG', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', ...cli.hostEnv].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));

export function voice(model, limit) {
  const empty = '/var/tmp/ofline/empty', spent = { calls: 0, costUsd: 0 };
  fs.mkdirSync(empty, { recursive: true });
  // who: what it is and what it does goes as the system prompt, in place of the one of the coding agent. What it reads goes as the message.
  async function say(who, reads) {
    if (spent.costUsd >= limit) throw new Error(`the talk reached its limit of ${limit} dollars`);
    const command = cli.command({ model, maxCostUsd: limit }).concat('--system-prompt', who).flatMap((a, i, all) => (a === who ? [a] : all[i - 1] === '--tools' ? [''] : a === '--allowedTools' || all[i - 1] === '--allowedTools' ? [] : [a]));
    const run = await runSandboxed(command, { cwd: empty, env, input: reads, timeoutMs: 600000, hide: [...repoFolders(), path.join(os.homedir(), '.claude', 'projects')] });
    const r = cli.readResult(run.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }));
    if (!r) throw new Error(`no answer: ${run.stderr.slice(-300)}`);
    spent.costUsd += r.costUsd || 0; spent.calls++;
    return r.text.trim();
  }
  return { say, spent };
}
