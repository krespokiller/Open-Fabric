// What a client who marks lines has answered. A mark is a number of the list, or a +, a colon and a few words. Everything else in the answer is chatter.
const MARK = /^\W{0,3}(\d+|\+)\W{0,3} *:/;
export const LONGEST = 17; // the number, the colon and 15 words, more or less

/** `kept`: the marks that can be read. `long`: the ones that have to be said again shorter. `ok`: nothing is wrong. None of the three: it did not answer what it was asked. */
export function readMarks(text, most = LONGEST) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean), marks = lines.filter((l) => MARK.test(l)), short = (l) => l.split(/\s+/).length <= most;
  return { kept: marks.filter(short), long: marks.filter((l) => !short(l)), ok: !marks.length && lines.some((l) => /^\W*(ok|okay)\W*$/i.test(l)) };
}

/** A sheet of questions: parts with a title and one question in each line. They are numbered here, and what goes over the limit stays out. */
export function readSheet(text, most = Infinity) {
  let n = 0;
  return text.split(/\n(?=## )/).map((x) => x.trim()).filter((x) => x.startsWith('## ')).map((x) => ({
    title: x.split('\n')[0].slice(3).trim(),
    asks: x.split('\n').slice(1).map((l) => l.match(/^\s*(?:[-*]|\d+[.)]) +(.+)$/)?.[1].trim()).flatMap((l) => (l && n < most ? [{ n: n += 1, text: l }] : [])),
  })).filter((p) => p.asks.length);
}

/** The sheet with some parts before and one at the end, `[title, questions]`, numbered again. They are long: what they ask takes more than a few words to answer. */
export function inFront(parts, before, after) {
  let n = 0; const long = ([title, asks]) => ({ title, long: true, asks: asks.map((text) => ({ text })) });
  return [...before.map(long), ...parts, long(after)].filter((p) => p.asks.length).map((p) => ({ ...p, asks: p.asks.map((q) => ({ n: n += 1, text: q.text })) }));
}

/** Its answers: a number, a colon (or a full stop) and the text. A line without a number goes with the one before. */
export function readAnswers(text) {
  const got = [];
  for (const l of text.split('\n')) {
    const m = l.match(/^\s*(?:[-*] +)?\**(\d+)\**\s*[:.)]\**\s*(.*)$/);
    if (m) got.push([Number(m[1]), m[2].trim()]); else if (got.length && l.trim()) got.at(-1)[1] = `${got.at(-1)[1]} ${l.trim()}`.trim();
  }
  return got.filter(([, t]) => t);
}

/** A text with its lines numbered, and the same text once some of them are taken out (`12: OUT`) or written again (`12: the new line`). What it was told in another way changes nothing. */
export const byLines = (text) => text.split('\n').map((l, i) => (l.trim() ? `${i + 1}: ${l}` : '')).join('\n');
export function redLine(text, marks) {
  const lines = text.split('\n'), done = { out: 0, again: 0 };
  const got = new Map(marks.split('\n').map((l) => l.match(/^\s*(\d+)\s*:\s?(.*)$/)).filter((m) => m && m[2].trim() && lines[m[1] - 1]?.trim()).map((m) => [Number(m[1]), m[2]]));
  const left = lines.flatMap((l, i) => {
    const m = got.get(i + 1);
    if (m === undefined || m.trim() === l.trim()) return [l];
    if (/^\W*OUT\W*$/.test(m)) { done.out++; return []; }
    done.again++; return [`${l.match(/^\s*/)[0]}${m.trim()}`];
  });
  return { text: left.join('\n'), ...done };
}

/** What the client says of a case: `away` (that person is turned away) or `let` (they get it), with or without something more. Anything else is not an answer. */
export function sortCase(text) {
  return String(text ?? '').match(/^\W*(away|let)\b/i)?.[1].toLowerCase() ?? null;
}

/** What was read to the client with what they touched, one line for each thing: `{ text, how }`. `how` is what they said, and is not there if they let it pass; what they added has no `text`. */
export function settle(parts) {
  return parts.map(({ title, asks, marks }) => {
    const how = new Map(), more = [];
    for (const m of marks) {
      const [, n, t] = m.match(/^\W*?(\d+|\+)\W*?[:.)]\W*(.+)$/) ?? [];
      if (!t) continue;
      if (n !== '+' && asks.some((q) => q.n === Number(n))) how.set(Number(n), how.has(Number(n)) ? `${how.get(Number(n))} ${t.trim()}` : t.trim()); else more.push(t.trim());
    }
    return { title, lines: [...asks.map((q) => ({ text: q.text, ...(how.has(q.n) && { how: how.get(q.n) }) })), ...more.map((t) => ({ how: t }))] };
  });
}

/** Only what the client said: their turns of the talk and, below, their answers to the sheet that the order carries, each with its question. */
export function clientWords(talk, order = '') {
  const turns = talk.split(/\n\n(?=\*\*(?:Client|Workshop):\*\* )/).filter((t) => t.startsWith('**Client:**')).map((t) => t.slice(11).trim());
  const sheet = order.match(/^## What the client answered afterwards\n([^]*?)(?=^## |(?![^]))/m)?.[1].trim();
  return [...turns, ...(sheet ? [sheet] : [])].join('\n\n');
}

/** The refusals of an order, `line | what | words | whom`, one for each line and thing. Words that the client never said count as none (`invented`): a model that is asked for a quotation makes one up. */
export function readRefusals(text, said) {
  const plain = (t) => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim(), all = ` ${plain(said)} `, seen = new Map();
  for (const l of text.split('\n')) {
    const m = l.replace(/^\s*[-*|]\s*/, '').split('|').map((x) => x.trim());
    if (m.length < 4 || !/^\D{0,6}\d+/.test(m[0]) || !m[1]) continue;
    const line = Number(m[0].match(/\d+/)[0]), q = plain(m[2]), none = !q || q === 'none';
    const there = !none && q.split(' ').length > 2 && m[2].split(/\.{3}|\u2026/).map(plain).filter(Boolean).every((p) => all.includes(` ${p} `));
    const one = { line, what: m[1], ...(there && { words: m[2].replace(/^["'\u201c]+|["'\u201d]+$/g, ''), whom: m[3] }), ...(!there && !none && { invented: true }) }, before = seen.get(line) ?? [];
    if (before.some((r) => plain(r.what) === plain(one.what) || (r.words && r.words === one.words))) continue;
    seen.set(line, [...before, one]);
  }
  return [...seen.values()].flat().sort((a, b) => a.line - b.line);
}

/** The order with what the client answered to the sheet below it. `said`: the questions with their part and answer. `none`: the ones whose answer says nothing, when somebody has looked. */
export function withAnswers(order, parts, said, { none = new Set(), first = false } = {}) {
  const known = said.filter((x) => /[\p{L}\d]/u.test(x.answer) && !none.has(x.n));
  const byPart = (list, bare) => parts.map((p) => ({ title: p.title, asks: list.filter((x) => x.part === p.title) })).filter((p) => p.asks.length)
    .map((p) => `### ${p.title}\n\n${p.asks.map((q) => (bare ? `- ${q.text}` : `- ${q.text}\n  **${q.answer}**`)).join('\n')}`).join('\n\n');
  return { known, sheet: byPart(said), order: `${order}

## What the client answered afterwards

Asked one by one before building, in their words. It is the last word: where it says something else than what is above, this counts.

${byPart(known)}

## What the client has ${first ? 'no rule for' : 'never thought about'}

They were asked this too, and had no ${first ? 'rule' : 'answer'}. Decide it in the way that lets people do more. If the order above asks for something that is in this list as a condition, a limit or a step, it was an idea of the workshop and not of the client: it is offered, and nobody is turned away for not meeting it.

${byPart(said.filter((x) => !known.includes(x)), !first) || '(nothing)'}

## Before refusing something that is not written here

A refusal that nobody asked for turns away a customer. Refuse what is written, and only to those of whom it is written: a limit for some people is not a limit for the others. Refuse also what is evident in any business like this one, what makes no sense (an amount below zero, a thing that does not exist), what would leave the accounts or the places wrong, and what one person must not see or do of another. For the rest, let it through.
` };
}
