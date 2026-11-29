// Fast checks for bench/controls/rule-coverage.mjs and its mutants. They need no Docker and no model: the build, the
// start and the gauges are fakes. The fake gauges return test ids, names and messages, and the tests assert that none of
// them reaches the CSV or the printed lines.
// Run from bench/:  node --test test/rule-coverage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { InfraError, ROOT } from '../src/util.mjs';
import { SUITES } from '../src/judge.mjs';
import { loadStack } from '../src/workspace.mjs';
import { SLOT_FUNCTION } from '../controls/answer-marks.mjs';
import {
  ALL_SLOTS, CSV_HEADER, MUTANTS_DIR, answerHash, collectWrongAnswers, extractSlotContent, formatSummary, gaugeCounts, gaugeOutcome,
  groupAnswers, invisibleMutants, loadRules, main, makeRow, makeRunCell, parseCsv, referenceProblems, resumeState, rowKey, toCsv, toCsvRow,
} from '../controls/rule-coverage.mjs';

const SCRIPT = path.join(ROOT, 'controls', 'rule-coverage.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ofb-rule-coverage-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const STACKS = ['nextjs', 'django'];
const SLOT_NAMES = Object.keys(SLOT_FUNCTION);
const rules = loadRules();
const eol = (text) => text.replace(/\r\n/g, '\n');
const referenceFile = (stack, slot) => path.join(ROOT, 'stacks', stack, 'gold', loadStack(stack).kit.slots[slot]);
const mutantPath = (stack, slot, rule) => path.join(MUTANTS_DIR, stack, slot, `${rule}${path.extname(loadStack(stack).kit.slots[slot])}`);
const readMutant = (stack, slot, rule) => eol(fs.readFileSync(mutantPath(stack, slot, rule), 'utf8'));
const readReference = (stack, slot) => eol(fs.readFileSync(referenceFile(stack, slot), 'utf8'));

// ---- the mutant files ---------------------------------------------------------------------------------------------------

test('every rule of rules.json has its mutant file in each stack it names, and every mutant file is named in rules.json', () => {
  const expected = new Set();
  for (const [rule, info] of Object.entries(rules)) {
    assert.ok(SLOT_NAMES.includes(info.slot), `${rule}: unknown slot ${info.slot}`);
    assert.ok(typeof info.description === 'string' && info.description.length > 10 && !info.description.includes('\n'), `${rule}: one-line description`);
    assert.ok(Array.isArray(info.stacks) && info.stacks.length, `${rule}: stacks`);
    for (const stack of info.stacks) {
      assert.ok(STACKS.includes(stack), `${rule}: unknown stack ${stack}`);
      assert.ok(fs.existsSync(mutantPath(stack, info.slot, rule)), `${rule}: no file for ${stack}`);
      expected.add(path.relative(MUTANTS_DIR, mutantPath(stack, info.slot, rule)).split(path.sep).join('/'));
    }
  }
  const found = [];
  for (const stack of fs.readdirSync(MUTANTS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    for (const slot of fs.readdirSync(path.join(MUTANTS_DIR, stack.name))) {
      for (const f of fs.readdirSync(path.join(MUTANTS_DIR, stack.name, slot), { withFileTypes: true })) if (f.isFile()) found.push(`${stack.name}/${slot}/${f.name}`);
    }
  }
  assert.deepEqual(found.sort(), [...expected].sort());
  assert.deepEqual(Object.keys(rules).filter((r) => rules[r].slot === 'cart'), ['C1', 'C2', 'C3', 'C4']);
});

test('a rule id is unique across slots, and its slot is a slot of every stack it names', () => {
  for (const [rule, info] of Object.entries(rules)) {
    for (const stack of info.stacks) assert.ok(loadStack(stack).kit.slots[info.slot], `${rule}: ${stack} has no slot ${info.slot}`);
  }
});

test('every mutant differs from its reference, opens with a comment that names its rule, and keeps the name, the signature and the exports', () => {
  for (const [rule, info] of Object.entries(rules)) {
    for (const stack of info.stacks) {
      const who = `${stack}/${info.slot}/${rule}`;
      const ref = readReference(stack, info.slot);
      const mutant = readMutant(stack, info.slot, rule);
      const [first, ...rest] = mutant.split('\n');
      assert.match(first, /^(\/\/|#) /, `${who}: first line is a comment`);
      assert.ok(first.includes(rule) && first.includes(info.description), `${who}: the comment names the rule`);
      const body = rest.join('\n');
      assert.notEqual(body, ref, `${who}: identical to the reference`);
      // The function the installed code imports is still defined under its name.
      const [ts, py] = SLOT_FUNCTION[info.slot];
      assert.match(body, new RegExp(path.extname(mutantPath(stack, info.slot, rule)) === '.ts' ? `export function ${ts}\\b` : `^def ${py}\\b`, 'm'), `${who}: function`);
      // Every line that declares something the rest of the service depends on is still there, character for character.
      const keep = ref.split('\n').filter((l) => /^(export |def |import |from |[A-Z_]+ = )/.test(l));
      for (const line of keep) assert.ok(body.split('\n').includes(line), `${who}: lost the line "${line}"`);
      // One rule: only a few lines differ from the reference.
      const count = (lines) => lines.reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map());
      const a = count(ref.split('\n'));
      const b = count(body.split('\n'));
      let changed = 0;
      for (const k of new Set([...a.keys(), ...b.keys()])) changed += Math.abs((a.get(k) ?? 0) - (b.get(k) ?? 0));
      assert.ok(changed >= 1 && changed <= 6, `${who}: ${changed} lines differ from the reference`);
    }
  }
});

test('two mutants of the same slot and stack are never identical, so one file carries one rule', () => {
  for (const stack of STACKS) {
    for (const slot of SLOT_NAMES) {
      const bodies = Object.entries(rules).filter(([, i]) => i.slot === slot && i.stacks.includes(stack))
        .map(([rule]) => readMutant(stack, slot, rule).split('\n').slice(1).join('\n'));
      assert.equal(new Set(bodies).size, bodies.length, `${stack}/${slot}`);
    }
  }
});

test('no mutant is reachable from the arms: nothing under arms/ mentions the mutants folder', () => {
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/controls[\\/]mutants|rule-coverage/.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(ROOT, p));
    }
  };
  walk(path.join(ROOT, 'arms'));
  assert.deepEqual(hits, []);
});

// ---- the answers of a campaign --------------------------------------------------------------------------------------------

const block = (file, code) => `<<<FILE ${file}\n${code}>>>FILE`;

test('the slot file is extracted from a plain block, a "```FILE" block and a block with a fence inside', () => {
  const code = 'def parse_cart(body):\n    return None\n';
  assert.equal(extractSlotContent(`Here you go.\n\n${block('core/cart.py', code)}\n`, 'core/cart.py'), code);
  assert.equal(extractSlotContent(`\`\`\`FILE core/cart.py\n${code}\`\`\`\n`, 'core/cart.py'), code);
  assert.equal(extractSlotContent(block('core/cart.py', `\`\`\`python\n${code}\`\`\`\n`), 'core/cart.py'), code);
  assert.equal(extractSlotContent(block('`core/cart.py` (the slot)', code), 'core/cart.py'), code);
});

test('an answer that writes no slot file, or leaves its block open, has no content to replay', () => {
  const code = 'x = 1\n';
  assert.equal(extractSlotContent(block('core/other.py', code), 'core/cart.py'), null);
  assert.equal(extractSlotContent(`<<<FILE core/cart.py\n${code}`, 'core/cart.py'), null);
  assert.equal(extractSlotContent('no blocks at all', 'core/cart.py'), null);
  assert.equal(extractSlotContent(block('../core/cart.py', code), 'core/cart.py'), null);
  // The last block for the same path wins, as in the harness.
  assert.equal(extractSlotContent(`${block('core/cart.py', 'a = 1\n')}\n${block('core/cart.py', 'b = 2\n')}`, 'core/cart.py'), 'b = 2\n');
});

test('identical contents of one stack and slot are grouped with their multiplicity, in a stable order', () => {
  const a = (stack, slot, content) => ({ stack, slot, run: '1', content });
  const groups = groupAnswers([a('nextjs', 'cart', 'X'), a('django', 'cart', 'Y'), a('nextjs', 'cart', 'X'), a('nextjs', 'cart', 'Z'), a('nextjs', 'discount', 'X'), a('nextjs', 'cart', 'X')]);
  assert.equal(groups.length, 4);
  const x = groups.find((g) => g.stack === 'nextjs' && g.slot === 'cart' && g.content === 'X');
  assert.equal(x.multiplicity, 3);
  assert.equal(x.id, answerHash('X'));
  assert.equal(x.kind, 'e04-answer');
  assert.equal(groups.find((g) => g.slot === 'discount').multiplicity, 1, 'the same text in another slot is another answer');
  assert.deepEqual(groups.map((g) => `${g.stack}/${g.slot}`), ['django/cart', 'nextjs/cart', 'nextjs/cart', 'nextjs/discount']);
  assert.match(answerHash('X'), /^[0-9a-f]{12}$/);
});

let counter = 0;
// A campaign folder: runs.csv and transcripts. Every run folder also gets a metrics.json that is a directory, so any read of it fails.
function makeCampaign(runs) {
  const dir = path.join(tmp, `campaign-${++counter}`);
  fs.mkdirSync(dir, { recursive: true });
  const lines = ['stack,arm,run,calls,slot,correct'];
  for (const r of runs) {
    lines.push(`${r.stack},${r.arm ?? `kit-bare.${r.slot}`},${r.run},1,${r.slot ?? ''},${r.correct}`);
    const runDir = path.join(dir, 'runs', `${r.stack}__${r.arm ?? `kit-bare.${r.slot}`}__${r.run}`);
    fs.mkdirSync(path.join(runDir, 'metrics.json'), { recursive: true });
    if (r.answer !== undefined) {
      const first = JSON.stringify({ attempt: 1, messages: [], answer: { content: r.answer } });
      fs.writeFileSync(path.join(runDir, 'transcript.jsonl'), `${first}\n${JSON.stringify({ attempt: 2, answer: { content: 'later' } })}\n`);
    }
  }
  fs.writeFileSync(path.join(dir, 'runs.csv'), `${lines.join('\n')}\n`);
  return dir;
}

test('the wrong first answers of a campaign are read from runs.csv and the transcripts, never from metrics.json', () => {
  const cart = (n) => block('core/cart.py', `def parse_cart(body):\n    return ${n}\n`);
  const dir = makeCampaign([
    { stack: 'django', slot: 'cart', run: 1, correct: 0, answer: cart(1) },
    { stack: 'django', slot: 'cart', run: 2, correct: 1, answer: cart(2) }, // correct: not replayed
    { stack: 'django', slot: 'cart', run: 3, correct: 0, answer: cart(1) },
    { stack: 'django', slot: 'cart', run: 4, correct: 0, answer: block('core/other.py', 'x = 1\n') }, // wrote no slot file
    { stack: 'django', slot: 'cart', run: 5, correct: 0 }, // no transcript
    { stack: 'django', arm: 'bare', run: 1, correct: 0, answer: 'whole service' }, // not a kit run
    { stack: 'nextjs', slot: 'cart', run: 1, correct: 0, answer: block('lib/of/cart.ts', 'export function parseCart() { return null; }\n') },
  ]);
  const found = collectWrongAnswers(dir);
  assert.deepEqual(found.answers.map((a) => `${a.stack}/${a.slot}/${a.run}`), ['django/cart/1', 'django/cart/3', 'nextjs/cart/1']);
  assert.equal(found.answers[0].content, 'def parse_cart(body):\n    return 1\n');
  assert.equal(found.unwritten.length, 1);
  assert.equal(found.missing.length, 1);
  const groups = groupAnswers(found.answers);
  assert.equal(groups.find((g) => g.stack === 'django').multiplicity, 2, 'the first answer only: the second line of the transcript is ignored');
});

// ---- the gauges and the rows ------------------------------------------------------------------------------------------------

test('the outcome of a gauge is caught, let through or build stops it, from the counts', () => {
  assert.equal(gaugeOutcome(true, 3, 4), 'caught');
  assert.equal(gaugeOutcome(true, 0, 4), 'caught');
  assert.equal(gaugeOutcome(true, 4, 4), 'let through');
  assert.equal(gaugeOutcome(false, 0, 4), 'build stops it');
  assert.equal(gaugeOutcome(false, 4, 4), 'build stops it');
  assert.throws(() => gaugeOutcome(true, 0, 0), RangeError, 'a gauge that ran nothing says nothing');
});

const counts = (over = {}) => ({ smoke_passed: 4, smoke_total: 4, public_passed: 8, public_total: 8, hidden_passed: 21, hidden_total: 21, hidden2_passed: 26, hidden2_total: 26, ...over });
const item = (over = {}) => ({ stack: 'nextjs', slot: 'cart', kind: 'mutant', id: 'C1', multiplicity: 1, content: 'x', ...over });

test('the three gauges are the 4 basic checks, the 12 public checks and the two hidden suites together', () => {
  assert.deepEqual(gaugeCounts(counts({ smoke_passed: 3, public_passed: 7, hidden_passed: 20, hidden2_passed: 25 })), {
    basic: { passed: 3, total: 4 }, public: { passed: 10, total: 12 }, judge: { passed: 45, total: 47 },
  });
  const row = makeRow(item(), { built: true, counts: counts({ public_passed: 7 }) }, 'h1');
  assert.deepEqual([row.basic_outcome, row.public_outcome, row.judge_outcome], ['let through', 'caught', 'let through']);
  assert.deepEqual([row.public_passed, row.public_total, row.hidden_total, row.hidden2_total, row.built], [11, 12, 21, 26, 1]);
  const stopped = makeRow(item(), { built: false, counts: counts({ smoke_passed: 0, public_passed: 0, hidden_passed: 0, hidden2_passed: 0 }) }, 'h1');
  assert.deepEqual([stopped.basic_outcome, stopped.public_outcome, stopped.judge_outcome, stopped.built], ['build stops it', 'build stops it', 'build stops it', 0]);
  const hole = makeRow(item(), { built: true, counts: counts({ hidden2_passed: 20 }) }, 'h1');
  assert.deepEqual([hole.basic_outcome, hole.public_outcome, hole.judge_outcome], ['let through', 'let through', 'caught']);
});

test('a reference that does not pass every gauge, or does not build, is a problem', () => {
  const ok = makeRow(item({ slot: ALL_SLOTS, kind: 'reference', id: 'reference' }), { built: true, counts: counts() }, 'h1');
  assert.deepEqual(referenceProblems(ok), []);
  const bad = makeRow(item({ slot: ALL_SLOTS, kind: 'reference', id: 'reference' }), { built: true, counts: counts({ hidden2_passed: 25 }) }, 'h1');
  assert.deepEqual(referenceProblems(bad), ['reference nextjs: hidden2 fails the reference (25/26)']);
  const stopped = makeRow(item({ kind: 'reference' }), { built: false, counts: counts({ smoke_passed: 0, public_passed: 0, hidden_passed: 0, hidden2_passed: 0 }) }, 'h1');
  assert.match(referenceProblems(stopped)[0], /did not build/);
});

test('the CSV header is the one documented, and a row written with toCsvRow is read back by parseCsv with its types', () => {
  assert.equal(CSV_HEADER, 'stack,slot,kind,id,multiplicity,built,basic_passed,basic_total,basic_outcome,public_passed,public_total,public_outcome,hidden_passed,hidden_total,hidden2_passed,hidden2_total,judge_outcome,experiment_hash');
  const rows = [
    makeRow(item(), { built: true, counts: counts({ hidden_passed: 20 }) }, 'h1'),
    makeRow(item({ kind: 'e04-answer', id: 'abc123def456', multiplicity: 3 }), { built: false, counts: counts({ smoke_passed: 0, public_passed: 0, hidden_passed: 0, hidden2_passed: 0 }) }, 'h1'),
  ];
  assert.equal(toCsv(rows), `${CSV_HEADER}\n${rows.map(toCsvRow).join('\n')}\n`);
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
  assert.equal(toCsv(rows).split('\n')[1], 'nextjs,cart,mutant,C1,1,1,4,4,let through,12,12,let through,20,21,26,26,caught,h1');
});

// ---- resume ----------------------------------------------------------------------------------------------------------------

const PLAN = [
  item({ slot: ALL_SLOTS, kind: 'reference', id: 'reference' }), item({ id: 'C1' }), item({ id: 'C2' }), item({ kind: 'e04-answer', id: 'aaaaaaaaaaaa', multiplicity: 2 }),
];
const done = (it, over = {}) => makeRow(it, { built: true, counts: counts(over) }, 'h1');

test('resume: the replays already in the CSV are kept and skipped, the others are left to run in plan order', () => {
  const s = resumeState(PLAN, toCsv([done(PLAN[0]), done(PLAN[2], { hidden_passed: 1 })]), 'h1');
  assert.deepEqual(s.todo.map(rowKey), [PLAN[1], PLAN[3]].map(rowKey));
  assert.deepEqual(s.skipped.map(rowKey), [PLAN[0], PLAN[2]].map(rowKey));
  assert.equal(s.rows.length, 2);
  assert.equal(s.needsHeader, false);
  const fresh = resumeState(PLAN, null, 'h1');
  assert.equal(fresh.todo.length, 4);
  assert.equal(fresh.needsHeader, true);
});

test('resume: a failed reference row is run again, and a mutant that was let through is not', () => {
  const s = resumeState(PLAN, toCsv([done(PLAN[0], { hidden_passed: 20 }), done(PLAN[1])]), 'h1');
  assert.deepEqual(s.todo.map(rowKey), [PLAN[0], PLAN[2], PLAN[3]].map(rowKey));
});

test('resume: another experiment hash, another header or a damaged row is refused', () => {
  assert.throws(() => resumeState(PLAN, toCsv([done(PLAN[1])]), 'h2'), /different experiment hash/);
  assert.throws(() => resumeState(PLAN, 'a,b\n1,2\n', 'h1'), /header/);
  assert.throws(() => resumeState(PLAN, `${CSV_HEADER}\nnextjs,cart\n`, 'h1'), /line 2/);
  assert.throws(() => resumeState(PLAN, `${toCsv([done(PLAN[1])]).replace('let through', 'maybe')}`, 'h1'), /outcome/);
});

// ---- the whole run, with a fake machine -----------------------------------------------------------------------------------

const SECRETS = ['HIDDEN-SECRET-TEST-ID', 'secret hidden test name', 'secret expected value 987654'];

// A machine with no Docker: createWorkspace makes an empty folder, startApp "builds" what behaviour() says about the slot
// file the replay wrote, and judge returns results with ids, names and messages that must never come out.
function fakeMachine(behaviour, { stopAfter = Infinity } = {}) {
  const calls = [];
  const apps = new Map();
  const deps = {
    createWorkspace: (stack, dest) => {
      for (const file of Object.values(stack.kit.slots)) fs.mkdirSync(path.join(dest, path.dirname(file)), { recursive: true }); // the folders the real workspace has
      return dest;
    },
    loadStack,
    log: () => {},
    startApp: async (stack, workspace) => {
      if (calls.length >= stopAfter) throw new InfraError('docker', 'the daemon went away\nsecond line');
      const files = fs.readdirSync(workspace, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
      const content = files.length ? fs.readFileSync(path.join(files[0].parentPath, files[0].name), 'utf8') : null;
      const id = content === null ? 'reference' : (/E11 mutant (\w+)/.exec(content)?.[1] ?? `answer:${content}`);
      calls.push(`${stack.name}/${id}`);
      const b = behaviour(id, stack.name);
      if (!b.built) return { ok: false, phase: 'build', reason: 'x', output: 'build output' };
      const baseUrl = `fake://${calls.length}`;
      apps.set(baseUrl, b.failing ?? {});
      return { ok: true, baseUrl, psp: { reset: async () => {} }, stop: async () => {} };
    },
    judge: async (baseUrl, psp, names) => {
      const failing = apps.get(baseUrl);
      return names.flatMap((suite) => SUITES[suite].map((_, i) => {
        const pass = i >= (failing[suite] ?? 0);
        return { suite, id: SECRETS[0], name: SECRETS[1], pass, ...(pass ? {} : { error: SECRETS[2] }) };
      }));
    },
  };
  return { calls, runCell: makeRunCell(deps) };
}

// Default behaviour: the reference passes, every mutant is caught by the three gauges; a few special cases.
const behaviour = (id) => {
  if (id === 'reference') return { built: true };
  if (id === 'C4') return { built: true }; // nothing sees it
  if (id === 'W1') return { built: true, failing: { hidden: 1 } }; // only the judge sees it
  if (id === 'D3') return { built: false };
  if (id.startsWith('answer:') && id.includes('BROKEN')) return { built: false };
  if (id.startsWith('answer:') && id.includes('JUDGEONLY')) return { built: true, failing: { hidden2: 2 } };
  return { built: true, failing: { smoke: 1, public: 1, hidden: 1 } };
};

const quiet = () => {
  const out = { logs: [], errors: [] };
  out.log = (s) => out.logs.push(s);
  out.error = (s) => out.errors.push(s);
  out.text = () => [...out.logs, ...out.errors].join('\n');
  return out;
};
let outCounter = 0;
const outDir = () => path.join(tmp, `out-${++outCounter}`);
const readCsv = (out) => parseCsv(fs.readFileSync(path.join(out, 'rule-coverage.csv'), 'utf8'));
const ruleCount = (stack, slots = SLOT_NAMES) => Object.values(rules).filter((r) => r.stacks.includes(stack) && slots.includes(r.slot)).length;

test('a run replays the reference first, then every mutant, and writes one row each with the right outcomes', async () => {
  const out = outDir();
  const io = quiet();
  const m = fakeMachine(behaviour);
  const code = await main(['--stacks', 'nextjs,django', '--out', out], { runCell: m.runCell, hash: () => 'h1', ...io });
  assert.equal(code, 0, io.text());
  assert.deepEqual(m.calls.slice(0, 2), ['nextjs/reference', 'django/reference'], 'the reference of each stack runs before any mutant');
  const rows = readCsv(out);
  assert.equal(rows.length, 2 + ruleCount('nextjs') + ruleCount('django'));
  const cell = (stack, id) => rows.find((r) => r.stack === stack && r.id === id);
  assert.deepEqual([cell('nextjs', 'reference').basic_outcome, cell('nextjs', 'reference').judge_outcome, cell('nextjs', 'reference').slot], ['let through', 'let through', 'all']);
  assert.deepEqual([cell('django', 'S1').basic_outcome, cell('django', 'S1').public_outcome, cell('django', 'S1').judge_outcome], ['caught', 'caught', 'caught']);
  assert.deepEqual([cell('django', 'W1').basic_outcome, cell('django', 'W1').public_outcome, cell('django', 'W1').judge_outcome], ['let through', 'let through', 'caught']);
  assert.deepEqual([cell('nextjs', 'D3').built, cell('nextjs', 'D3').judge_outcome], [0, 'build stops it']);
  assert.deepEqual([cell('nextjs', 'C4').basic_outcome, cell('nextjs', 'C4').public_outcome, cell('nextjs', 'C4').judge_outcome], ['let through', 'let through', 'let through']);
  assert.deepEqual([cell('nextjs', 'S1').public_passed, cell('nextjs', 'S1').public_total, cell('nextjs', 'S1').hidden_total, cell('nextjs', 'S1').hidden2_total], [10, 12, SUITES.hidden.length, SUITES.hidden2.length]);
  // The workspace and the app folder of every replay are removed once it is judged.
  assert.equal(fs.existsSync(path.join(out, 'nextjs', 'cart', 'C1', 'workspace')), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'meta.json'), 'utf8')).control, 'rule-coverage');
});

test('the summary says which gauges caught each rule, and lists under its own heading the mutants that every gauge lets through', async () => {
  const out = outDir();
  const io = quiet();
  const m = fakeMachine(behaviour);
  await main(['--stacks', 'nextjs', '--slots', 'cart,webhook', '--out', out], { runCell: m.runCell, hash: () => 'h1', ...io });
  const text = io.logs.join('\n');
  assert.match(text, /The judge cannot see it/);
  const afterHeading = text.split('The judge cannot see it')[1];
  assert.match(afterHeading, /nextjs C4 \(cart\)/);
  assert.doesNotMatch(afterHeading.split('\n').slice(0, 3).join('\n'), /W1/, 'a mutant that only the judge catches is not listed there');
  assert.match(text, /nextjs\s+W1\s+webhook\s+let through\s+let through\s+caught/);
  assert.match(text, /nextjs\s+C1\s+cart\s+caught\s+caught\s+caught/);
  assert.equal(invisibleMutants(readCsv(out)).length, 1);
  assert.match(text, /The reference passes every gauge in nextjs/);
});

test('--slots and --rules narrow the mutants, and the reference control still runs once per stack', async () => {
  const out = outDir();
  const m = fakeMachine(behaviour);
  assert.equal(await main(['--stacks', 'django', '--slots', 'signature,webhook', '--rules', 'S1,W1,C1', '--out', out], { runCell: m.runCell, hash: () => 'h1', ...quiet() }), 0);
  assert.deepEqual(m.calls, ['django/reference', 'django/S1', 'django/W1']);
});

test('a reference that fails a gauge stops the run with exit code 1 before any mutant, and says which gauge', async () => {
  const out = outDir();
  const io = quiet();
  const m = fakeMachine((id, stack) => (id === 'reference' && stack === 'django' ? { built: true, failing: { hidden2: 1 } } : behaviour(id)));
  const code = await main(['--stacks', 'nextjs,django', '--out', out], { runCell: m.runCell, hash: () => 'h1', ...io });
  assert.equal(code, 1);
  assert.deepEqual(m.calls, ['nextjs/reference', 'django/reference'], 'no mutant was replayed');
  assert.match(io.errors.join('\n'), /PROBLEM reference django: hidden2 fails the reference \(\d+\/\d+\)/);
  assert.match(io.errors.join('\n'), /nothing else can be read/);
  assert.doesNotMatch(io.logs.join('\n'), /Rule coverage/);
  assert.equal(readCsv(out).length, 2);
});

test('a reference that does not build stops the run with exit code 1', async () => {
  const io = quiet();
  const m = fakeMachine((id) => (id === 'reference' ? { built: false } : behaviour(id)));
  assert.equal(await main(['--stacks', 'nextjs', '--out', outDir()], { runCell: m.runCell, hash: () => 'h1', ...io }), 1);
  assert.deepEqual(m.calls, ['nextjs/reference']);
});

test('resume: a second run with the same --out skips the rows already written and continues where the first stopped', async () => {
  const out = outDir();
  const first = fakeMachine(behaviour, { stopAfter: 5 });
  const io1 = quiet();
  assert.equal(await main(['--stacks', 'nextjs', '--slots', 'signature', '--out', out], { runCell: first.runCell, hash: () => 'h1', ...io1 }), 1, 'a machine problem is exit code 1');
  assert.match(io1.errors.join('\n'), /environment error \(docker\): the daemon went away/);
  assert.doesNotMatch(io1.errors.join('\n'), /second line/);
  assert.equal(first.calls.length, 5);
  assert.equal(readCsv(out).length, 5, 'rows were appended as they finished');
  const second = fakeMachine(behaviour);
  const io2 = quiet();
  assert.equal(await main(['--stacks', 'nextjs', '--slots', 'signature', '--out', out], { runCell: second.runCell, hash: () => 'h1', ...io2 }), 0, io2.text());
  assert.equal(second.calls.length, 1 + 7 - 5, 'only the replays not written yet');
  assert.ok(second.calls.every((c) => !first.calls.includes(c)));
  assert.equal(io2.logs.filter((l) => /taken from the earlier run/.test(l)).length, 5);
  assert.equal(readCsv(out).length, 8);
  const third = fakeMachine(behaviour);
  assert.equal(await main(['--stacks', 'nextjs', '--slots', 'signature', '--out', out], { runCell: third.runCell, hash: () => 'h1', ...quiet() }), 0);
  assert.deepEqual(third.calls, []);
});

test('resume: rows from another experiment hash are refused', async () => {
  const out = outDir();
  await main(['--stacks', 'nextjs', '--rules', 'S1', '--out', out], { runCell: fakeMachine(behaviour).runCell, hash: () => 'h1', ...quiet() });
  const io = quiet();
  const m = fakeMachine(behaviour);
  assert.equal(await main(['--stacks', 'nextjs', '--rules', 'S1', '--out', out], { runCell: m.runCell, hash: () => 'h2', ...io }), 1);
  assert.match(io.errors.join('\n'), /different experiment hash/);
  assert.deepEqual(m.calls, []);
});

test('the experiment hash moving during the run is exit code 1', async () => {
  let n = 0;
  const io = quiet();
  const code = await main(['--stacks', 'nextjs', '--rules', 'S1', '--out', outDir()], { runCell: fakeMachine(behaviour).runCell, hash: () => `h${++n}`, ...io });
  assert.equal(code, 1);
  assert.match(io.errors.join('\n'), /experiment hash changed/);
});

test('an --out inside a hashed folder is refused with exit code 2, and nothing is built or created', async () => {
  for (const d of ['task', 'arms', 'suites', 'src', 'stacks']) {
    const io = quiet();
    const m = fakeMachine(behaviour);
    const out = path.join(ROOT, d, 'never-created');
    assert.equal(await main(['--stacks', 'nextjs', '--out', out], { runCell: m.runCell, hash: () => 'h1', ...io }), 2, d);
    assert.match(io.errors.join('\n'), /experiment hash/);
    assert.deepEqual(m.calls, []);
    assert.equal(fs.existsSync(out), false);
  }
});

test('bad arguments give exit code 2 and a message, before anything is built', async () => {
  const cases = [
    [[], /--out is required/],
    [['--out', outDir(), '--stacks', 'nosuch'], /unknown stack/],
    [['--out', outDir(), '--stacks', 'nextjs', '--slots', 'nosuch'], /unknown slot/],
    [['--out', outDir(), '--rules', 'ZZ9'], /unknown rule "ZZ9"/],
    [['--out', outDir(), '--bogus'], /Unknown option|bogus/i],
    [['--out', outDir(), '--answers', path.join(tmp, 'nope')], /no runs\.csv/],
    [['--out', outDir(), '--runtime', 'native'], /docker/],
  ];
  for (const [args, re] of cases) {
    const io = quiet();
    const m = fakeMachine(behaviour);
    assert.equal(await main(args, { runCell: m.runCell, hash: () => 'h1', ...io }), 2, args.join(' '));
    assert.match(io.errors.join('\n'), re);
    assert.deepEqual(m.calls, []);
  }
});

test('the script run from the command line with bad arguments exits with 2 and prints nothing to stdout', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--stacks', 'nosuch', '--out', path.join(tmp, 'never')], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown stack/);
  assert.equal(r.stdout, '');
  assert.equal(fs.existsSync(path.join(tmp, 'never')), false);
  const help = spawnSync(process.execPath, [SCRIPT, '--help'], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage: node controls\/rule-coverage\.mjs/);
});

test('--answers replays each distinct wrong answer once and counts its multiplicity; the summary compares the gauges', async () => {
  const out = outDir();
  const cart = (tag) => block('core/cart.py', `# ${tag}\ndef parse_cart(body):\n    return None\n`);
  const dir = makeCampaign([
    { stack: 'django', slot: 'cart', run: 1, correct: 0, answer: cart('BROKEN') },
    { stack: 'django', slot: 'cart', run: 2, correct: 0, answer: cart('JUDGEONLY') },
    { stack: 'django', slot: 'cart', run: 3, correct: 0, answer: cart('JUDGEONLY') },
    { stack: 'django', slot: 'cart', run: 4, correct: 0, answer: cart('JUDGEONLY') },
    { stack: 'django', slot: 'cart', run: 5, correct: 1, answer: cart('RIGHT') },
    { stack: 'django', slot: 'cart', run: 6, correct: 0, answer: cart('OTHER') },
    { stack: 'django', slot: 'ledger', run: 1, correct: 0, answer: block('core/ledger.py', '# BROKEN\ndef ledger_entries(a, b, c):\n    return []\n') },
  ]);
  const io = quiet();
  const m = fakeMachine(behaviour);
  const code = await main(['--stacks', 'django', '--slots', 'cart', '--rules', 'C1', '--answers', dir, '--out', out], { runCell: m.runCell, hash: () => 'h1', ...io });
  assert.equal(code, 0, io.text());
  assert.equal(m.calls.length, 1 + 1 + 3, 'the reference, one mutant and three distinct answers: the ledger answer is outside --slots');
  const answers = readCsv(out).filter((r) => r.kind === 'e04-answer');
  assert.deepEqual(answers.map((r) => [r.multiplicity, r.built, r.judge_outcome]).sort(), [[1, 0, 'build stops it'], [1, 1, 'caught'], [3, 1, 'caught']].sort());
  const judgeOnly = answers.find((r) => r.multiplicity === 3);
  assert.deepEqual([judgeOnly.basic_outcome, judgeOnly.public_outcome], ['let through', 'let through']);
  assert.match(io.logs.join('\n'), /answers: 5 wrong first answers in the selected cells, 3 distinct/);
  assert.match(io.logs.join('\n'), /django\s+cart\s+5\s+3\s+1\s+1\s+1\s+4\s+3\s+0/, 'runs, distinct, build stops, the three gauges, public misses and judge catches, no gauge catches');
});

test('a replay that ran no test at all is a machine problem with exit code 1, never "let through"', async () => {
  const empty = makeRunCell({
    loadStack,
    log: () => {},
    createWorkspace: (s, d) => { fs.mkdirSync(d, { recursive: true }); return d; },
    startApp: async () => ({ ok: true, baseUrl: 'x', psp: { reset: async () => {} }, stop: async () => {} }),
    judge: async () => [],
  });
  const io = quiet();
  assert.equal(await main(['--stacks', 'nextjs', '--out', outDir()], { runCell: empty, hash: () => 'h1', ...io }), 1);
  assert.match(io.errors.join('\n'), /ran no test/);
});

test('the real replay installs the reference, writes the mutant over the slot file, judges with the four suites and cleans up', async () => {
  const seen = {};
  const out = outDir();
  const run = makeRunCell({
    loadStack,
    log: () => {},
    createWorkspace: (stack, dest, o) => { seen.overlay = o.overlay; fs.mkdirSync(path.join(dest, path.dirname(stack.kit.slots.cart)), { recursive: true }); return dest; },
    startApp: async (stack, workspace, o) => {
      seen.slotFile = fs.readFileSync(path.join(workspace, stack.kit.slots.cart), 'utf8');
      seen.runtime = o.runtime;
      seen.workDir = o.workDir;
      return { ok: true, baseUrl: 'b', psp: { reset: async () => { seen.reset = true; } }, stop: async () => { seen.stopped = true; } };
    },
    judge: async (baseUrl, psp, names) => { seen.names = names; return names.flatMap((suite) => SUITES[suite].map(() => ({ suite, pass: true }))); },
  });
  const res = await run(item({ stack: 'django', content: 'MUTANT TEXT' }), { out, runtime: 'docker' });
  assert.equal(res.built, true);
  assert.deepEqual(Object.keys(res.counts).sort(), ['hidden2_passed', 'hidden2_total', 'hidden_passed', 'hidden_total', 'public_passed', 'public_total', 'smoke_passed', 'smoke_total']);
  assert.deepEqual([seen.overlay, seen.slotFile, seen.runtime, seen.reset, seen.stopped], ['gold', 'MUTANT TEXT', 'docker', true, true]);
  assert.deepEqual(seen.names, ['smoke', 'public', 'hidden', 'hidden2']);
  assert.equal(fs.existsSync(path.join(out, 'django', 'cart', 'C1', 'workspace')), false);
  assert.equal(fs.existsSync(seen.workDir), false);
});

test('nothing printed or written holds the id, the name or the message of a test', async () => {
  const out = outDir();
  const io = quiet();
  const cart = block('core/cart.py', '# BROKEN\ndef parse_cart(body):\n    return None\n');
  const dir = makeCampaign([{ stack: 'django', slot: 'cart', run: 1, correct: 0, answer: cart }, { stack: 'django', slot: 'cart', run: 2, correct: 0, answer: block('core/cart.py', '# x\ndef parse_cart(body):\n    return 1\n') }]);
  const m = fakeMachine(behaviour);
  await main(['--stacks', 'nextjs,django', '--answers', dir, '--out', out], { runCell: m.runCell, hash: () => 'h1', ...io });
  const written = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else written.push(fs.readFileSync(p, 'utf8')); } };
  walk(out);
  const everything = [io.text(), ...written].join('\n');
  assert.ok(everything.length > 1000);
  for (const secret of SECRETS) assert.ok(!everything.includes(secret), `leaked: ${secret}`);
  assert.equal(formatSummary(readCsv(out), rules).includes(SECRETS[1]), false);
});
