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

// A model that plays the client says yes to what sounds sensible, and makes up a rule on the spot when it is asked for one. The owner of a business does not say
// that a rule is theirs when it is not. So, before what the client says is heard, it is put side by side with what they know. Only for clients played by a model.
export const memoryOf = (knows) => `Below is everything that a person knows of their business. They have been asked something and are about to answer. Before they speak, you put the answer side by side with what they know, sentence by sentence, and give it back put right:
- What agrees with what they know stays as it is, word for word.
- What says otherwise is changed to how it is: another figure, other people, another moment.
- A rule, a limit, a condition, a step, a figure or a permission that is not in what they know is taken out, however sensible it sounds, and in its place they say in a few words that they have no rule for that. This is also so when they say yes to something that somebody else proposed or supposed ("yes", "that sounds good", "exactly"): if what was proposed is not in what they know, they have no rule for that.
- If what they know answers what was asked and the answer says that they do not know, or leaves out half, the answer is what they know.
Do not add anything else, do not explain, and do not say that you changed something. Keep the voice, the length and the form: if it is a list with numbers, each number once and with its same first word where the form asks for one. Write only the answer.

---

# What they know

${knows}`;
export const remember = async (say, knows, asked, answer) => {
  const t = await say(memoryOf(knows), `# What they are asked\n\n${asked}\n\n---\n\n# What they are about to answer\n\n${answer}`);
  return t && !/what they know|put right|side by side/i.test(t) ? t : answer;
};

const env = Object.fromEntries(['PATH', 'HOME', 'LANG', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', ...cli.hostEnv].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));

/** Two voices, when who asks and who plays the client are different models: `say` is who asks, `answer` the client, and `spent` what both cost. */
export function voices(model, clientModel, limit) {
  const a = voice(model, limit); if (!clientModel || clientModel === model) return { say: a.say, answer: a.say, spent: a.spent };
  const b = voice(clientModel, limit);
  return { say: a.say, answer: b.say, spent: { get calls() { return a.spent.calls + b.spent.calls; }, get costUsd() { return a.spent.costUsd + b.spent.costUsd; }, get clientCostUsd() { return b.spent.costUsd; } } };
}

// `folder`: it can besides read the files of that folder, and has no other tool.
export function voice(model, limit, { folder } = {}) {
  const empty = '/var/tmp/ofline/empty', spent = { calls: 0, costUsd: 0 };
  fs.mkdirSync(empty, { recursive: true });
  // who: what it is and what it does goes as the system prompt, in place of the one of the coding agent. What it reads goes as the message.
  async function say(who, reads) {
    if (spent.costUsd >= limit) throw new Error(`the talk reached its limit of ${limit} dollars`);
    const command = cli.command({ model, maxCostUsd: limit }).concat('--system-prompt', who).flatMap((a, i, all) => (a === who ? [a] : all[i - 1] === '--tools' ? [folder ? 'Read' : ''] : a === '--allowedTools' ? (folder ? [a] : []) : all[i - 1] === '--allowedTools' ? (folder ? ['Read'] : []) : [a]));
    const run = await runSandboxed(command, { cwd: folder ?? empty, env, input: reads, timeoutMs: 600000, hide: [...repoFolders(), path.join(os.homedir(), '.claude', 'projects')] });
    const r = cli.readResult(run.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }));
    if (!r) throw new Error(`no answer: ${run.stderr.slice(-300)}`);
    spent.costUsd += r.costUsd || 0; spent.calls++;
    return r.text.trim();
  }
  return { say, spent };
}
