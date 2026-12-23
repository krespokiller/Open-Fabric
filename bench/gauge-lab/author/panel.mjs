// The questions of a contract, answered by a panel: several agents read the brief and the questions, each one alone. A question is
// settled only when all of them give the same answer; the others stay open. A refusal that less than four of five want becomes open.
//   node author/panel.mjs --contract FILE --brief booking --out DIR [--size 5] [--model haiku]
// Writes DIR/contract.mjs, the same contract with `answers`, and DIR/panel.json with the votes. It costs money.
// Each member works in an empty folder of its own under /var/tmp, which stays there.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { claudeCode } from '../../src/solvers/claude-code.mjs';
import { runSandboxed } from '../../src/solvers/sandbox.mjs';
import { ROOT } from '../../src/util.mjs';

const { values: v } = parseArgs({ options: { contract: { type: 'string' }, brief: { type: 'string' }, 'brief-file': { type: 'string' }, out: { type: 'string' }, size: { type: 'string', default: '5' }, model: { type: 'string', default: 'haiku' } } });
const source = fs.readFileSync(v.contract, 'utf8');
const brief = fs.readFileSync(v['brief-file'] || path.join(ROOT, 'task', `${v.brief}.md`), 'utf8');
const lines = source.split('\n');
const HEAD = 'export default {';
const at = source.indexOf(HEAD);
if (at < 0) throw new Error(`the contract has no "${HEAD}"`);

// The call that a line belongs to: the last one named above it.
const callAt = (i) => {
  for (let j = i; j >= 0; j--) {
    const m = /call: ['"]([A-Z]+ [^'"]+)/.exec(lines[j]);
    if (m) return m[1];
    if (/^\s*event\b/.test(lines[j])) return 'POST /webhooks/payments';
  }
  return '';
};
// A rule inside a function that several calls share belongs to all of them.
const usedBy = (i) => {
  for (let j = i; j >= 0; j--) {
    const m = /^(?:const|function) (\w+)/.exec(lines[j]);
    if (m) return [...new Set(lines.flatMap((l, n) => (n > i && l.includes(`${m[1]}(`) ? [callAt(n)] : [])))].filter(Boolean).join(', ');
  }
  return '';
};
const questions = [];
for (const [i, line] of lines.entries()) {
  for (const m of line.matchAll(/x\.(unsure|refuse)\((['"`])((?:\\.|(?!\2).)*)\2\)/g)) {
    const q = m[3].replace(/\\(.)/g, '$1');
    // Whether a thing exists is not a question: the kit asks for things that do not exist anyway.
    if (m[1] === 'refuse' && /\.find\(.*\|\|\s*x\.refuse/.test(line)) continue;
    if (q.includes('${') || questions.some((x) => x.q === q && x.call === callAt(i))) continue;
    questions.push({ q, asked: m[1] === 'unsure', call: callAt(i), shown: callAt(i) || usedBy(i), code: lines.slice(Math.max(0, i - 5), i + 4).join('\n') });
  }
}

const cases = questions.map((x, i) => `<case n="${i + 1}" call="${x.shown}" question="${x.q}">\n${x.code}\n</case>`).join('\n\n');
const prompt = `A client wrote the brief below, and a team is about to build the service. Somebody wrote the business rules of the brief as code, to check the finished service with them. In some cases the code refuses the call, x.refuse, and in others it says that the brief does not tell, x.unsure. The author can be wrong in both: a refusal that nobody asked for, or a doubt about something that is plain. You decide each case. Answer from the brief and from what any sensible owner of this business wants. Use no tools.

The answers:

- "refuse": the service must refuse this call with a 4xx, and nothing changes. A service that accepts it does harm to the client or to their customers.
- "nothing": nothing may change, and the service can answer what it likes. For a call that arrives late or again and has nothing left to do.
- "accept": the service must accept this call like any other. A service that refuses it does harm.
- "open": two careful builders could do it differently and the client would accept both, or the client has to say it.

A service that does something else than your answer will be rejected, and a careful builder who read the same brief will lose their work if you are wrong. So choose one of the first three only when a service that does otherwise is clearly defective. In doubt, "open".

Look for the words of the brief that decide each case, and copy them exactly. Read who may make a call as it is written: if the brief names a role, everybody with that role may, and if it names one person, such as "the customer who made it", only that person may. When no words decide, write null, and then only plain harm is a reason to refuse: somebody changes what is of another person, sees their money, gets something that is not theirs, or asks for what cannot happen any more.

${cases}

<brief>
${brief}
</brief>

Think about each case in one line. Then finish with one JSON object in a \`\`\`json block: for each case its number, the answer and the words, such as {"1": ["open", null], "2": ["refuse", "At most 3 books at a time"]}.`;

const passed = [...claudeCode.hostEnv, 'HOME', 'LANG', 'PATH', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'];
const env = Object.fromEntries(passed.filter((n) => process.env[n]).map((n) => [n, process.env[n]]));
const hide = [path.dirname(ROOT), path.join(os.homedir(), '.claude', 'projects'), path.join(os.homedir(), '.codex', 'sessions')];
const parse = (line) => { try { return [JSON.parse(line)]; } catch { return []; } };

const plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

async function member() {
  const cwd = fs.mkdtempSync('/var/tmp/panel-');
  let costUsd = null;
  try {
    const r = await runSandboxed(claudeCode.command({ model: v.model, maxCostUsd: 0.5 }), { cwd, env, input: prompt, timeoutMs: 10 * 60_000, hide });
    const events = r.stdout.split('\n').flatMap(parse);
    costUsd = claudeCode.readResult(events)?.costUsd ?? null;
    const said = events.filter((e) => e.type === 'assistant').flatMap((e) => e.message.content).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    const given = JSON.parse([...said.matchAll(/```json\s*([\s\S]*?)```/g)].at(-1)[1]);
    const votes = Object.fromEntries(Object.entries(given).map(([n, a]) => [n, [].concat(a)[0]]).map(([n, a]) => [n, a === 'accept' ? 'normal' : a]));
    const words = Object.fromEntries(Object.entries(given).map(([n, a]) => [n, typeof [].concat(a)[1] === 'string' ? { text: a[1], inBrief: plain(brief).includes(plain(a[1])) } : null]));
    return { votes, words, said, costUsd };
  } catch (e) { return { error: e.message, votes: {}, costUsd }; }
}

fs.mkdirSync(v.out, { recursive: true });
const members = questions.length ? await Promise.all(Array.from({ length: Number(v.size) }, member)) : [];
const heard = members.filter((m) => !m.error);
const answers = {};
const table = questions.map((x, i) => {
  const votes = heard.map((m) => m.votes[i + 1] || 'open');
  const same = heard.length === members.length && new Set(votes).size === 1;
  const key = x.call ? `${x.call}: ${x.q}` : x.q;
  // A doubt is settled by all of them. A refusal stays when four of five want it: a wrong refusal rejects every sound service.
  if (x.asked && same && ['refuse', 'nothing', 'normal'].includes(votes[0])) answers[key] = votes[0];
  if (!x.asked && heard.length && votes.filter((y) => y === 'refuse').length < 0.8 * heard.length) answers[key] = votes.filter((y) => y === 'nothing').length * 2 > heard.length ? 'nothing' : 'open';
  return { q: x.q, asked: x.asked, call: x.call, words: heard.map((m) => m.words[i + 1]), votes, now: answers[key] || null };
});
const written = JSON.stringify(answers, null, 2).replaceAll('\n', '\n  ');
fs.writeFileSync(path.join(v.out, 'contract.mjs'), `${source.slice(0, at)}${HEAD}\n  answers: ${written},${source.slice(at + HEAD.length)}`);
const costUsd = members.reduce((a, m) => a + (m.costUsd || 0), 0);
const settled = Object.keys(answers).length;
fs.writeFileSync(path.join(v.out, 'panel.json'), JSON.stringify({ size: members.length, heard: heard.length, costUsd, table, members }, null, 1));
fs.writeFileSync(path.join(v.out, 'metrics.json'), JSON.stringify({ brief: v.brief, arm: 'panel', costUsd, questions: questions.length, settled }, null, 1));
for (const t of table) console.log(`${t.votes.join(' ').padEnd(40)} ${t.asked ? 'doubt  ' : 'refusal'} ${t.now ? `=> ${t.now}` : '         '} ${t.call || '(shared)'} | ${t.q}`);
for (const m of members) if (m.error) console.log(`!! a member was not heard: ${m.error}`);
console.log(`${questions.length} questions, ${settled} settled, ${heard.length}/${members.length} heard, US$${costUsd.toFixed(3)}`);
