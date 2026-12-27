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

// Who the client is when a model takes its place, in every conversation of the line.
export const clientOf = (knows) => `You are the client in this conversation. What follows is who you are and what you know of your business. Answer what you are asked, in your own everyday words and with the exact figures when they ask for them, as a busy person would. You do not list things that nobody asked about, and you do not say that they are forgetting something. If they suppose something that is not so in your business, correct it. If they ask something that is not written below, you have never thought about it: say so and let them decide. But look first whether what you know answers it, also in part. If they ask in general whether something is missing, you remember at most two things, the first that come to mind. You are a person in a conversation: you never speak of notes, of instructions or of a part that you play, and you never copy what follows as a list. Write only what you say.\n\n---\n\n${knows}`;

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
