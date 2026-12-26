// The first station of the line: somebody who takes the order talks with the client until the order is complete, reads it back, and writes it.
//   node talk.mjs --idea FILE --client FILE --out DIR [--model haiku] [--turns 14] [--max-cost-usd 1] [--inspect 2 | --again 2] [--after DIR] [--propose | --deny]
// Both are models without tools. The client knows only its file and forgets, as people do: what nobody asks about, it brings up two things at most.
// The other knows only what the client says. A person can take the place of the client: it is only text that comes and goes.
// With --inspect N, somebody who does not talk with the client reads the talk when the questions end, up to N times, and gives back what is still
// open; the one who talks asks it in their own way. With --again N, the one who talks does that reading alone, without the other.
// With --after DIR, the questions are the ones of a finished talk and it goes on from there. With --propose, instead of reading back what was said, the
// client gets in writing how everything will work, also what nobody spoke of, and corrects it.
// With --deny, it says what will be free because nobody spoke of a rule, subject by subject, for the client to deny. Leaves OUT/talk.md, OUT/order.md (what the builders read) and OUT/talk.json (cost and turns).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { repoFolders } from '../src/solvers/agent.mjs';
import { claudeCode as cli } from '../src/solvers/claude-code.mjs';
import { runSandboxed } from '../src/solvers/sandbox.mjs';

const { values: v } = parseArgs({ options: { idea: { type: 'string' }, client: { type: 'string' }, out: { type: 'string' }, model: { type: 'string', default: 'haiku' }, turns: { type: 'string', default: '14' }, 'max-cost-usd': { type: 'string', default: '1' }, inspect: { type: 'string', default: '0' }, again: { type: 'string', default: '0' }, after: { type: 'string' }, propose: { type: 'boolean', default: false }, deny: { type: 'boolean', default: false } } });
const out = path.resolve(v.out), MOST = Number(v.turns), LIMIT = Number(v['max-cost-usd']);
if (fs.existsSync(out)) { console.error(`${out} exists: a talk never starts over another`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const empty = path.join('/var/tmp/ofline', 'empty'); fs.mkdirSync(empty, { recursive: true });
const idea = fs.readFileSync(v.idea, 'utf8').trim(), knows = fs.readFileSync(v.client, 'utf8').trim(), talk = [{ who: 'Client', text: idea }];
let costUsd = 0, calls = 0, outOfPart = 0;

const env = Object.fromEntries(['PATH', 'HOME', 'LANG', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', ...cli.hostEnv].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
// who: what it is and what it does goes as the system prompt, in place of the one of the coding agent. What it reads goes as the message.
async function say(who, reads) {
  if (costUsd >= LIMIT) throw new Error(`the talk reached its limit of ${LIMIT} dollars`);
  const command = cli.command({ model: v.model, maxCostUsd: LIMIT }).concat('--system-prompt', who).flatMap((a, i, all) => (a === who ? [a] : all[i - 1] === '--tools' ? [''] : a === '--allowedTools' || all[i - 1] === '--allowedTools' ? [] : [a]));
  const run = await runSandboxed(command, { cwd: empty, env, input: reads, timeoutMs: 600000, hide: [...repoFolders(), path.join(os.homedir(), '.claude', 'projects')] });
  const r = cli.readResult(run.stdout.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }));
  if (!r) throw new Error(`no answer: ${run.stderr.slice(-300)}`);
  costUsd += r.costUsd || 0; calls++;
  return r.text.trim();
}
// A model that plays the client can forget its part in a long talk and answer as an assistant, or speak of its notes. That turn is asked again,
// and a talk where it happens three times in a row is worth nothing.
const LEFT = /\b(I'?m|I am) (Claude|an AI|an assistant|ready to)\b|as an AI|working directory|what would you like me to|how can I help|(don't|do not) see (a|any|the) (task|request|question)|\b(my|the) notes\b|my (role|instructions|profile)\b|the (client|user) (is|would|says|knows)/i;
async function client(extra = '') {
  for (let n = 0; n < 3; n++) {
    const text = await say(`${CLIENT}${extra}`, `# The conversation until now\n\n${written()}\n\n---\n\nIt is your turn. Say what you answer as the client, and nothing else.`);
    if (text && !LEFT.test(text)) return text;
    outOfPart++; fs.appendFileSync(path.join(out, 'out-of-part.md'), `${text}\n\n----\n\n`);
  }
  throw new Error('the client left its part three times in a row');
}
const written = () => talk.map((t) => `**${t.who}:** ${t.text}`).join('\n\n');
const keep = () => fs.writeFileSync(path.join(out, 'talk.md'), `${written()}\n`);

const TAKER = `You take orders in a workshop that makes software for businesses. A client has an idea, and you talk with them until you know their business well enough for somebody else to build it without asking anything more. The people who build it will read only what you write at the end, and what nobody asked will come out wrong.

Talk as a good professional does with somebody who knows their trade and nothing of computers: in everyday words, warm and short, a few questions that belong together each time, starting from what they have just told you. Ask for the figures, the limits, the exceptions, who may do what and who may not, and what happens when something goes wrong or arrives late. People do not say what is obvious to them: when you suppose something, say it aloud so that they can correct you. Ask also in which money and in which city they work, and how their people should get in.`;
const CLIENT = `You are the client in this conversation. What follows is who you are and what you know of your business. Answer what you are asked, in your own everyday words and with the exact figures when they ask for them, as a busy person would. You do not list things that nobody asked about, and you do not say that they are forgetting something. If they suppose something that is not so in your business, correct it. If they ask something that is not written below, you have never thought about it: say so and let them decide. But look first whether what you know answers it, also in part. If they ask in general whether something is missing, you remember at most two things, the first that come to mind. You are a person in a conversation: you never speak of notes, of instructions or of a part that you play, and you never copy what follows as a list. Write only what you say.\n\n---\n\n${knows}`;

const INSPECTOR = `You work in a workshop that makes software for businesses. A colleague has talked with a client, and before anybody builds you read the talk and look for what is still open. You do not talk with the client.

Go through the business in your head from beginning to end. Take each thing that is kept (a person, a booking, a payment, whatever this business has) and follow its life: how it is born, who may touch it, what can change and until when, how it ends, and what happens then to everything that hangs from it. Take each thing that somebody does and think what happens if they do it twice, too late, at the same moment as another person, or without the right to. Take each thing that somebody looks at: what they see, what they must not see, in what order. Take each figure: from when it counts, and what happens exactly at the limit.

Of everything that the talk leaves open, keep what would make the software wrong for this client if the builder guessed badly, and leave out what any sensible person would decide in the same way.`;
if (v.after) {
  const turns = fs.readFileSync(path.join(v.after, 'talk.md'), 'utf8').trim().split(/\n\n(?=\*\*(?:Client|Workshop):\*\* )/).map((s) => { const [, who, text] = s.match(/^\*\*(Client|Workshop):\*\* ([^]*)$/); return { who, text }; });
  if (turns.length < 4 || turns.some((x, i) => x.who !== (i % 2 ? 'Workshop' : 'Client'))) throw new Error('that talk cannot be continued');
  talk.splice(0, talk.length, ...turns.slice(0, -2)); // without its reading back
}
const PASSES = Number(v.inspect) || Number(v.again);
let ready = Boolean(v.after) && !PASSES, open = '', inspected = 0;
for (let turn = 1; turn <= MOST && !ready; turn++) {
  const asks = v.after && turn === 1 ? 'READY' : await say(`${TAKER}${open ? `\n\n${Number(v.inspect) ? 'A colleague' : 'You'} read the conversation${Number(v.inspect) ? '' : ' again'} and found this still open. Ask it in your own way, in the words of the client, a few things each time:\n\n${open}` : ''}\n\nWrite only what you say to the client now. When you have nothing left to ask, write only the word READY.`, `# The conversation until now\n\n${written()}`);
  ready = /^\W*READY\W*$/i.test(asks);
  if (ready && inspected < PASSES) {
    inspected++;
    open = await say(`${Number(v.inspect) ? INSPECTOR : `${TAKER}\n\nYou thought that you had finished asking. Before anybody builds, read the conversation again and look for what is still open.`}\n\nWrite only the list, the most important first, 15 at most, each one as a question. If nothing is left, write only the word NOTHING.`, `# The conversation\n\n${written()}`);
    fs.writeFileSync(path.join(out, `open-${inspected}.md`), `${open}\n`);
    if (!/^\W*NOTHING\W*$/i.test(open)) { ready = false; continue; }
  }
  if (ready) break;
  talk.push({ who: 'Workshop', text: asks }); keep();
  talk.push({ who: 'Client', text: await client() }); keep();
}
const PROPOSE = `You have finished asking. People remember little when they are asked, and see at once what is wrong when they read it. So write for the client how everything will work in their business once it is built, as if it were already working, in short plain sentences that can be true or false. Put what they told you, and also everything that nobody has spoken of and that somebody will have to decide: go through the life of each thing from beginning to end, what happens to the rest when one thing changes or ends, what happens when something is done twice, late, or by somebody who should not, who sees what and in which order, and what happens exactly at each limit, with a figure in each one. Where they said nothing, write what you believe most likely in a business like theirs, and mark it with (I suppose). Two pages at most, in short groups by subject. Ask them to correct whatever is not so.`;
const DENY = `You have finished asking. People remember little when they are asked, and answer at once when somebody says something about their business that is not so. So read back to the client, briefly, how you have understood that it works. After that tell them what will be free, because nobody has told you of a rule: go subject by subject through each thing that they keep and each thing that somebody does, and say it as something that will be possible. That it can be done as many times and for as much as one wants, at any moment and until the last one, by anybody, seen by everybody who gets in, and at no other price or cost. For example, for somebody who lends bicycles: "Anybody can take three bicycles at once. They can give them back at midnight. If one comes back broken, nobody pays." One short sentence for each, about their own things and with their words. Do not repeat there any rule that you know already: a sentence that forbids something does not belong there. Ask them which of those they would not allow, and how it is then.`;
const back = await say(v.deny ? `${TAKER}\n\n${DENY} Write only what you say.` : v.propose ? `${TAKER}\n\n${PROPOSE} Write only what you say.` : `${TAKER}\n\nYou have finished asking. Read back to the client what you have understood of how their business works, point by point and in everyday words, with every figure. After that, say aloud what you are going to decide yourself because nobody has spoken of it, also where you believe that there is no limit or no rule. Ask them to correct whatever is not so and to add what is missing. Write only what you say.`, `# The conversation until now\n\n${written()}`);
talk.push({ who: 'Workshop', text: back }); keep();
talk.push({ who: 'Client', text: await client('\n\n---\n\nNow they read back to you what they have understood. You are busy and read it once. Correct what they say that is not so. Of what they do not mention at all, you remember at most two things.') }); keep();
const order = await say(`${TAKER}\n\nThe conversation is over. Write the order for the people who will build it: everything the client said, complete and exact, ordered by subject, with every figure, limit and exception. Where the client corrected something, only the last word counts. Say apart what you decided yourself. Do not design the software. Write only the order, in Markdown.`, `# The conversation\n\n${written()}`);
fs.writeFileSync(path.join(out, 'order.md'), `${order}\n`);
fs.writeFileSync(path.join(out, 'talk.json'), JSON.stringify({ rounds: talk.filter((t) => t.who === 'Workshop').length, endedByItself: ready, inspected, calls, outOfPart, costUsd, words: { talk: written().split(/\s+/).length, order: order.split(/\s+/).length } }, null, 2));
console.log(`${path.basename(out)}: ${talk.length} turns of talk, ended by itself ${ready}, order of ${order.split(/\s+/).length} words, $${costUsd.toFixed(3)}`);
