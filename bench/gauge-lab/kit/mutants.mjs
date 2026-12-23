// Slightly wrong copies of a contract: `<` in place of `<=`, 3001 in place of 3000, a rule left out. They are the mistakes that
// a developer makes, so the steps worth sending to the service are the ones that tell the contract from its copies.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SWAP = { '<': ['<='], '<=': ['<'], '>': ['>='], '>=': ['>'], '===': ['!=='], '!==': ['==='], '&&': ['||'], '||': ['&&'], '+': ['-'], '-': ['+'], '*': ['/'], '/': ['*'], 'Math.ceil': ['Math.floor', 'Math.round'], 'Math.floor': ['Math.ceil', 'Math.round'], 'Math.round': ['Math.floor', 'Math.ceil'], 'Math.max': ['Math.min'], 'Math.min': ['Math.max'] };
const TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|Math\.\w+|=>|===|!==|<=|>=|&&|\|\||\+\+|--|\+=|-=|\*\*|[<>+\-*/]|(?<![\w.$])\d[\d_]*(?:\.\d+)?(?![\w.])/g;

// The same text, with its strings and comments blank.
const blank = (source) => source.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\/[^\n]*/g, (t) => t.replace(/[^\n]/g, ' '));

// A rule that walks from day to day never ends when a slightly wrong copy lets a day such as 'tomorrow' in. So each turn of a `for`
// or a `while` counts, and model.mjs stops the call when there are too many. The lines keep their numbers.
// With `marks`, each `if` also says which way it went, so the plan can look for the ways that no story has taken yet.
let decisions = 0;
export function countLoops(source, marks = false) {
  const bare = blank(source);
  const put = [];
  for (const m of marks ? bare.matchAll(/(?<![\w.$])if\s*\(/g) : []) {
    const from = m.index + m[0].length;
    let depth = 0; let end = from;
    for (; end < bare.length; end++) { if ('([{'.includes(bare[end])) depth++; else if (')]}'.includes(bare[end]) && --depth < 0) break; }
    put.push([from, `globalThis.$way(${++decisions}, (`], [end, '))']);
  }
  for (const m of bare.matchAll(/(?<![\w.$])(for|while)\s*\(/g)) {
    const from = m.index + m[0].length;
    let depth = 0; let end = from; const cuts = [];
    for (; end < bare.length; end++) { const c = bare[end]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (--depth < 0) break; } else if (c === ';' && !depth) cuts.push(end); }
    const [a, b] = m[1] === 'while' ? [from, end] : cuts.length === 2 ? [cuts[0] + 1, cuts[1]] : [0, 0];
    if (b) put.push([a, 'globalThis.$lap() && ('], [b, bare.slice(a, b).trim() ? ')' : 'true)']);
  }
  let out = ''; let at = 0;
  for (const [i, text] of put.sort((x, y) => x[0] - y[0])) { out += source.slice(at, i) + text; at = i; }
  return out + source.slice(at);
}

// Loads the text of a contract as if it were in its file.
const absolute = (file, code) => code.replace(/(from\s+|import\s+)(['"])(\.{1,2}\/[^'"]+)\2/g, (_, a, q, p) => `${a}${q}${pathToFileURL(path.resolve(path.dirname(file), p)).href}${q}`);
export async function loadText(file, source, to, marks = false) {
  fs.writeFileSync(to, countLoops(absolute(file, source), marks));
  return (await import(pathToFileURL(to).href)).default;
}

export function mutate(source) {
  const from = Math.max(0, source.search(/export default|const \w+ = \(|function /));
  const out = [];
  // Not a rule: how a call is written and which values to try.
  const wiring = (at) => { const start = source.lastIndexOf('\n', at - 1) + 1; const line = source.slice(start, source.indexOf('\n', at)); const run = line.indexOf('run:'); return /^\s*(who|call|path|query|body|examples|login|state):|^\s+[\w$]+: \{ who:|^const [A-Z_, =\d*]+;|= (ref|int|dec|time|day|oneOf|text|rows|many|opt)\(|\b\w+: (ref|int|dec|time|day|oneOf|text|email|rows|many|opt)\(|x\.(unsure|ignore)\(/.test(line) && (run < 0 || at < start + run); };
  // The same when the fields take several lines: from `body: {` to its closing bracket.
  const blocks = [];
  const bare = blank(source);
  for (const m of bare.matchAll(/^\s*(?:body|query|path|examples)\s*:/gm)) {
    let depth = 0; let i = m.index + m[0].length;
    for (; i < bare.length; i++) { if ('([{'.includes(bare[i])) depth++; else if (')]}'.includes(bare[i])) { if (--depth < 0) break; } else if (bare[i] === ',' && depth === 0) break; }
    blocks.push([m.index, i]);
  }
  const add = (at, was, now) => { if (at >= from && !wiring(at) && !blocks.some(([a, b]) => at >= a && at < b)) out.push({ line: source.slice(0, at).split('\n').length, what: `${was} -> ${now || '(removed)'}`, source: source.slice(0, at) + now + source.slice(at + was.length) }); };
  for (const m of source.matchAll(TOKEN)) {
    const t = m[0];
    if (SWAP[t]) for (const n of SWAP[t]) add(m.index, t, n);
    else if (/^\d/.test(t)) { const n = Number(t.replaceAll('_', '')); for (const v of [n + 1, ...(n > 0 ? [n - 1] : [])]) add(m.index, t, String(v)); }
    // One case less: `status === 'pending' || status === 'confirmed'` without one of the two.
    else if (/^['"]/.test(t) && /[!=]==\s*$/.test(source.slice(Math.max(0, m.index - 5), m.index)) && t.length > 2) add(m.index, t, "'\\u0001'");
    // One name less in a list of names, such as ['pending', 'confirmed'].
    else if (/^['"]/.test(t) && /[[,]\s*$/.test(source.slice(Math.max(0, m.index - 6), m.index)) && /^\s*[\],]/.test(source.slice(m.index + t.length, m.index + t.length + 4))) add(m.index, t, "'\\u0001'");
  }
  // A rule or a write forgotten: each line that is a whole statement.
  let at = 0;
  for (const line of source.split('\n')) {
    if (/^\s+(if \(.*\) .*;|[\w.$[\]]+ (=|\+=|-=) .*;|[\w.]+\.push\(.*\);|(x\.)?charge\(.*\);)\s*(\/\/.*)?$/.test(line) && !/^\s+(const|let) /.test(line)) add(at, line, '');
    at += line.length + 1;
  }
  return out;
}

// The call whose `run` holds each line of the source, or null for what several calls may use.
export function callsByLine(source) {
  const bare = blank(source); const out = [];
  const at = bare.search(/^ {2}calls\s*:\s*\{/m);
  if (at < 0) return out;
  let depth = 0; let name = null; let line = bare.slice(0, at).split('\n').length;
  for (let i = bare.indexOf('{', at); i < bare.length; i++) {
    const c = bare[i];
    if (c === '\n') line++;
    if (depth === 1 && !name && /[\w$]/.test(c)) { name = /^['"]?([\w$]+)['"]?\s*:/.exec(source.slice(i))?.[1] ?? null; if (name) { i += name.length - 1; } }
    if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (--depth === 0) break; }
    if (name) out[line] = line in out && out[line] !== name ? null : name;
    if (depth === 1 && c === '}') name = null;
  }
  return out;
}
export async function loadMutants(file, max = 400) {
  const source = fs.readFileSync(file, 'utf8');
  const owner = callsByLine(source);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
  let all = mutate(source);
  if (all.length > max) all = all.filter((_, i) => (i * max) % all.length < max);
  const out = [];
  try {
    for (const [i, m] of all.entries()) {
      try { out.push({ line: m.line, only: owner[m.line] ?? null, what: m.what, code: source.split('\n')[m.line - 1].trim(), contract: await loadText(file, m.source, path.join(dir, `m${i}.mjs`)) }); } catch { /* not a program: nobody would ship it */ }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return out;
}
