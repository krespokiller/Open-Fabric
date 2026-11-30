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
  ALL_SLOTS, ANSWER_RUNS_HEADER, CSV_HEADER, MUTANTS_DIR, answerHash, applyEdits, collectCampaignAnswers, collectWrongAnswers, extractSlotContent, formatSummary, gaugeCounts, gaugeOutcome,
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
    if (r.attempts !== undefined) { // one transcript line per attempt, as the harness appends them
      fs.writeFileSync(path.join(runDir, 'transcript.jsonl'), r.attempts.map((content, i) => `${JSON.stringify({ attempt: i + 1, messages: [], answer: { content } })}\n`).join(''));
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

// ---- the service catalog: rules that live outside the slots ----------------------------------------------------------------

const GOLD_FILES = {
  nextjs: { 'lib/of/handlers.ts': 'export const limit = 10;\nexport const mode = "strict";\n', 'lib/of/cart.ts': 'export const cart = 1;\n' },
  django: { 'core/views.py': 'LIMIT = 10\nMODE = "strict"\n', 'core/cart.py': 'cart = 1\n' },
};
const edit = (file, find, replace) => ({ file, find, replace });
const SERVICE_CATALOG = {
  ID1: {
    area: 'idempotency', description: 'a replayed request creates a second order', task: 'checkout',
    edits: { nextjs: [edit('lib/of/handlers.ts', 'limit = 10', 'limit = 99; // MUTANT-ID1')], django: [edit('core/views.py', 'LIMIT = 10', 'LIMIT = 99  # MUTANT-ID1')] },
  },
  ID2: {
    area: 'validation', description: 'the mode is not checked', task: 'checkout', note: 'only in nextjs',
    edits: { nextjs: [edit('lib/of/handlers.ts', 'mode = "strict"', 'mode = "loose"; // MUTANT-ID2')] },
  },
  ID3: {
    area: 'validation', description: 'the limit is not enforced', task: 'checkout',
    edits: { nextjs: [edit('lib/of/handlers.ts', 'limit = 10', 'limit = 0; // MUTANT-ID3')], django: [edit('core/views.py', 'LIMIT = 10', 'LIMIT = 0  # MUTANT-ID3')] },
  },
};
const SLOT_RULES_FIXTURE = { S1: { slot: 'signature', stacks: ['nextjs', 'django'], description: 'the signature is not checked at all' } };

// A rules folder (rules.json and service-rules.json) and a gold root, in a temp folder.
function serviceFixture(catalog = SERVICE_CATALOG, gold = GOLD_FILES) {
  const base = path.join(tmp, `service-${++counter}`);
  const rulesDir = path.join(base, 'mutants');
  const goldRoot = path.join(base, 'gold');
  fs.mkdirSync(rulesDir, { recursive: true });
  fs.writeFileSync(path.join(rulesDir, 'rules.json'), JSON.stringify(SLOT_RULES_FIXTURE));
  fs.writeFileSync(path.join(rulesDir, 'service-rules.json'), JSON.stringify(catalog));
  for (const [stack, files] of Object.entries(gold)) {
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(goldRoot, stack, file)), { recursive: true });
      fs.writeFileSync(path.join(goldRoot, stack, file), text);
    }
  }
  return { rulesDir, goldRoot, goldDir: (stack) => path.join(goldRoot, stack) };
}

// A machine whose installed reference is the fixture gold of the stack. startApp reads the text of the files: the marker
// "MUTANT-<id>" names the mutant, and no marker means the reference.
function serviceMachine(fx, behaviour, { onStart = () => {} } = {}) {
  const calls = [];
  const apps = new Map();
  const deps = {
    loadStack,
    log: () => {},
    createWorkspace: (stack, dest) => {
      fs.cpSync(path.join(fx.goldRoot, stack.name), dest, { recursive: true });
      return dest;
    },
    startApp: async (stack, workspace) => {
      const text = fs.readdirSync(workspace, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
        .map((e) => fs.readFileSync(path.join(e.parentPath, e.name), 'utf8')).join('\n');
      const id = /MUTANT-(\w+)/.exec(text)?.[1] ?? 'reference';
      calls.push(`${stack.name}/${id}`);
      onStart(stack, workspace, id);
      const b = behaviour(id, stack.name);
      if (!b.built) return { ok: false, phase: 'build', reason: 'x', output: 'build output' };
      const baseUrl = `fake://${calls.length}`;
      apps.set(baseUrl, b.failing ?? {});
      return { ok: true, baseUrl, psp: { reset: async () => {} }, stop: async () => {} };
    },
    judge: async (baseUrl, psp, names) => names.flatMap((suite) => SUITES[suite].map((_, i) => ({ suite, pass: i >= (apps.get(baseUrl)[suite] ?? 0) }))),
  };
  return { calls, runCell: makeRunCell(deps) };
}

const serviceBehaviour = (id, stack) => {
  if (id === 'reference') return { built: true };
  if (id === 'ID2') return { built: true, failing: { hidden: 1 } }; // only the judge sees it
  if (id === 'ID3' && stack === 'django') return { built: true }; // nothing sees it
  if (id === 'ID3') return { built: false }; // does not build
  return { built: true, failing: { smoke: 1, public: 1, hidden: 1 } };
};

const runService = (fx, args, machine, io = quiet()) => main(['--catalog', 'service', ...args], {
  runCell: machine.runCell, hash: () => 'h1', rulesDir: fx.rulesDir, goldDir: fx.goldDir, ...io,
});

test('service mode loads the catalog and plans the reference of each stack, then one item per rule and stack that has edits, with the area in the slot column', async () => {
  const fx = serviceFixture();
  const out = outDir();
  const io = quiet();
  const m = serviceMachine(fx, serviceBehaviour);
  const code = await runService(fx, ['--stacks', 'nextjs,django', '--out', out], m, io);
  assert.equal(code, 0, io.text());
  assert.deepEqual(m.calls, ['nextjs/reference', 'django/reference', 'nextjs/ID1', 'nextjs/ID2', 'nextjs/ID3', 'django/ID1', 'django/ID3']);
  const rows = readCsv(out);
  assert.equal(fs.readFileSync(path.join(out, 'rule-coverage.csv'), 'utf8').split('\n')[0], CSV_HEADER);
  const cell = (stack, id) => rows.find((r) => r.stack === stack && r.id === id);
  assert.deepEqual([cell('nextjs', 'ID1').slot, cell('nextjs', 'ID1').kind, cell('nextjs', 'ID1').multiplicity, cell('nextjs', 'ID1').experiment_hash], ['idempotency', 'mutant', 1, 'h1']);
  assert.equal(cell('nextjs', 'ID2').slot, 'validation');
  assert.deepEqual([cell('nextjs', 'reference').slot, cell('django', 'reference').judge_outcome], ['all', 'let through']);
  assert.deepEqual([cell('nextjs', 'ID1').basic_outcome, cell('nextjs', 'ID2').public_outcome, cell('nextjs', 'ID2').judge_outcome], ['caught', 'let through', 'caught']);
  assert.deepEqual([cell('nextjs', 'ID3').built, cell('django', 'ID3').judge_outcome], [0, 'let through']);
  assert.equal(rows.length, 2 + 5);
  assert.equal(fs.existsSync(path.join(out, 'nextjs', 'idempotency', 'ID1', 'workspace')), false);
});

test('service mode: --rules narrows by the ids of the service catalog, and an id of the slot catalog is unknown there', async () => {
  const fx = serviceFixture();
  const m = serviceMachine(fx, serviceBehaviour);
  assert.equal(await runService(fx, ['--stacks', 'django', '--rules', 'ID3,ID1', '--out', outDir()], m), 0);
  assert.deepEqual(m.calls, ['django/reference', 'django/ID1', 'django/ID3'], 'the order of the catalog, not of --rules');
  const io = quiet();
  const m2 = serviceMachine(fx, serviceBehaviour);
  assert.equal(await runService(fx, ['--stacks', 'django', '--rules', 'S1', '--out', outDir()], m2, io), 2);
  assert.match(io.errors.join('\n'), /unknown rule "S1" \(known: ID1, ID2, ID3\)/);
  assert.deepEqual(m2.calls, []);
});

test('service mode refuses --slots and --answers, an unknown --catalog and a missing catalog file, before anything is built', async () => {
  const fx = serviceFixture();
  const cases = [
    [['--slots', 'cart'], /--slots does not apply with --catalog service/],
    [['--answers', makeCampaign([])], /--answers does not apply with --catalog service/],
  ];
  for (const [args, re] of cases) {
    const io = quiet();
    const m = serviceMachine(fx, serviceBehaviour);
    assert.equal(await runService(fx, ['--stacks', 'nextjs', '--out', outDir(), ...args], m, io), 2, args.join(' '));
    assert.match(io.errors.join('\n'), re);
    assert.deepEqual(m.calls, []);
  }
  const io = quiet();
  assert.equal(await main(['--catalog', 'nosuch', '--out', outDir()], { runCell: serviceMachine(fx, serviceBehaviour).runCell, hash: () => 'h1', rulesDir: fx.rulesDir, ...io }), 2);
  assert.match(io.errors.join('\n'), /unknown --catalog "nosuch" \(slots or service\)/);
  const empty = path.join(tmp, `service-empty-${++counter}`);
  fs.mkdirSync(empty, { recursive: true });
  fs.copyFileSync(path.join(fx.rulesDir, 'rules.json'), path.join(empty, 'rules.json'));
  const io2 = quiet();
  assert.equal(await main(['--catalog', 'service', '--out', outDir()], { runCell: serviceMachine(fx, serviceBehaviour).runCell, hash: () => 'h1', rulesDir: empty, ...io2 }), 2);
  assert.match(io2.errors.join('\n'), /service-rules\.json/);
  const io3 = quiet();
  assert.equal(await main(['--check'], { rulesDir: fx.rulesDir, goldDir: fx.goldDir, ...io3 }), 2);
  assert.match(io3.errors.join('\n'), /--check needs --catalog service/);
  const io4 = quiet();
  assert.equal(await main(['--catalog', 'service', '--check', '--rules', 'ID1'], { rulesDir: fx.rulesDir, goldDir: fx.goldDir, ...io4 }), 2);
  assert.match(io4.errors.join('\n'), /--check validates the whole catalog/);
});

test('service mode installs the reference with no slot replaced, then applies each edit once to the installed copy and leaves the gold alone', async () => {
  const fx = serviceFixture();
  const seen = {};
  const m = serviceMachine(fx, serviceBehaviour, {
    onStart: (stack, workspace, id) => {
      seen[`${stack.name}/${id}`] = Object.fromEntries(Object.keys(GOLD_FILES[stack.name]).map((f) => [f, fs.readFileSync(path.join(workspace, f), 'utf8')]));
    },
  });
  assert.equal(await runService(fx, ['--stacks', 'nextjs', '--rules', 'ID1', '--out', outDir()], m), 0);
  assert.deepEqual(seen['nextjs/reference'], GOLD_FILES.nextjs, 'the reference is installed as it is');
  assert.deepEqual(seen['nextjs/ID1'], { 'lib/of/handlers.ts': 'export const limit = 99; // MUTANT-ID1;\nexport const mode = "strict";\n', 'lib/of/cart.ts': GOLD_FILES.nextjs['lib/of/cart.ts'] });
  assert.equal(fs.readFileSync(path.join(fx.goldRoot, 'nextjs', 'lib/of/handlers.ts'), 'utf8'), GOLD_FILES.nextjs['lib/of/handlers.ts']);
});

test('service mode: several edits of one item apply in order, and a "$&" in the replacement stays literal', () => {
  const dir = path.join(tmp, `apply-${++counter}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'a.txt'), 'one two\n');
  applyEdits(dir, [edit('a.txt', 'one', 'uno $&'), edit('a.txt', 'uno $& two', 'dos')], 'rule R, stack s', new Set());
  assert.equal(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'dos\n');
});

test('service mode: an edit whose "find" occurs zero or several times fails loudly, naming the rule, the stack and the file, and writes no row for it', async () => {
  for (const [find, times] of [['absent text', 0], ['export', 2]]) {
    const catalog = { ID1: { ...SERVICE_CATALOG.ID1, edits: { nextjs: [edit('lib/of/handlers.ts', find, 'x')] } } };
    const fx = serviceFixture(catalog);
    const out = outDir();
    const io = quiet();
    const m = serviceMachine(fx, serviceBehaviour);
    assert.equal(await runService(fx, ['--stacks', 'nextjs', '--out', out], m, io), 1);
    assert.match(io.errors.join('\n'), new RegExp(`rule ID1, stack nextjs: "find" occurs ${times} times in lib/of/handlers\\.ts, expected exactly once`));
    assert.match(io.errors.join('\n'), /catalog error/);
    assert.deepEqual(m.calls, ['nextjs/reference'], 'the broken mutant was never started');
    assert.deepEqual(readCsv(out).map(rowKey), ['nextjs/all/reference/reference']);
  }
});

test('service mode: an edit of a missing file, of a slot file or outside the workspace fails loudly', async () => {
  const cases = [
    ['lib/of/nosuch.ts', /lib\/of\/nosuch\.ts does not exist/],
    ['lib/of/cart.ts', /lib\/of\/cart\.ts is a slot file/],
    ['../escape.ts', /outside the workspace/],
  ];
  for (const [file, re] of cases) {
    const fx = serviceFixture({ ID1: { ...SERVICE_CATALOG.ID1, edits: { nextjs: [edit(file, 'cart', 'x')] } } });
    const io = quiet();
    const m = serviceMachine(fx, serviceBehaviour);
    assert.equal(await runService(fx, ['--stacks', 'nextjs', '--out', outDir()], m, io), 1, file);
    assert.match(io.errors.join('\n'), re);
    assert.match(io.errors.join('\n'), /rule ID1, stack nextjs/);
    assert.deepEqual(m.calls, ['nextjs/reference']);
  }
});

const check = async (fx, over = {}) => {
  const io = quiet();
  const code = await main(['--catalog', 'service', '--check'], { rulesDir: fx.rulesDir, goldDir: fx.goldDir, ...over, ...io });
  return { code, lines: io.logs, io };
};

test('--check on a clean catalog prints the count line and exits 0, with no machine, no hash and no --out', async () => {
  const fx = serviceFixture();
  let hashed = false;
  const { code, lines, io } = await check(fx, { hash: () => { hashed = true; return 'h'; }, runCell: () => { throw new Error('no machine'); } });
  assert.equal(code, 0, io.text());
  assert.deepEqual(lines, ['Checked 3 rules and 5 edits: 0 problems']);
  assert.equal(hashed, false);
  assert.deepEqual(io.errors, []);
});

test('--check prints one line per problem, then the count, and exits 1: file, slot file, find zero or several times, replace equal to find', async () => {
  const catalog = {
    ID1: { ...SERVICE_CATALOG.ID1, edits: { nextjs: [edit('lib/of/nosuch.ts', 'a', 'b')], django: [edit('core/views.py', 'LIMIT = 10', 'LIMIT = 10')] } },
    ID2: { ...SERVICE_CATALOG.ID2, edits: { nextjs: [edit('lib/of/cart.ts', 'cart', 'x'), edit('lib/of/handlers.ts', 'absent', 'x'), edit('lib/of/handlers.ts', 'export', 'x')] } },
  };
  const { code, lines } = await check(serviceFixture(catalog));
  assert.equal(code, 1);
  assert.deepEqual(lines, [
    'ID1 nextjs lib/of/nosuch.ts: the file does not exist in the gold',
    'ID1 django core/views.py: "replace" is the same as "find"',
    'ID2 nextjs lib/of/cart.ts: it is a slot file, and slots are measured by the slot catalog',
    'ID2 nextjs lib/of/handlers.ts: "find" occurs 0 times, expected exactly once',
    'ID2 nextjs lib/of/handlers.ts: "find" occurs 2 times, expected exactly once',
    'Checked 2 rules and 5 edits: 5 problems',
  ]);
});

test('--check follows the edits of one file in order, so a second edit can rely on the first', async () => {
  const ok = { ID1: { ...SERVICE_CATALOG.ID1, edits: { nextjs: [edit('lib/of/handlers.ts', 'limit = 10', 'limit = 11'), edit('lib/of/handlers.ts', 'limit = 11', 'limit = 12')] } } };
  assert.equal((await check(serviceFixture(ok))).code, 0);
  const twice = { ID1: { ...SERVICE_CATALOG.ID1, edits: { nextjs: [edit('lib/of/handlers.ts', 'limit = 10', 'limit = 11'), edit('lib/of/handlers.ts', 'limit = 10', 'limit = 12')] } } };
  const r = await check(serviceFixture(twice));
  assert.equal(r.code, 1);
  assert.match(r.lines[0], /ID1 nextjs lib\/of\/handlers\.ts: "find" occurs 0 times/);
});

test('--check reports missing fields, an id of the slot catalog, an unknown stack and empty or malformed edits', async () => {
  const catalog = {
    S1: SERVICE_CATALOG.ID1,
    ID2: { description: 'x', task: 'checkout', edits: { nextjs: [edit('lib/of/handlers.ts', 'limit = 10', 'limit = 11')] } },
    ID3: { ...SERVICE_CATALOG.ID1, edits: { spring: [edit('a', 'b', 'c')], django: [], nextjs: [{ file: 'lib/of/handlers.ts', find: 'limit = 10' }] } },
    ID4: { ...SERVICE_CATALOG.ID1, edits: {} },
    ID5: { ...SERVICE_CATALOG.ID1, area: 'all' },
  };
  delete catalog.ID5.edits;
  const { code, lines: raw } = await check(serviceFixture(catalog));
  const lines = raw.map((l) => l.replace(/\(stacks with slots: [^)]*\)/, '(stacks with slots: ...)'));
  assert.equal(code, 1);
  assert.deepEqual(lines, [
    'S1: the id is also a rule of the slot catalog',
    'ID2: "area" is missing or not a text',
    'ID3 spring: unknown stack (stacks with slots: ...)',
    'ID3 django: no edits',
    'ID3 nextjs edit 1: needs text "file", "find" and "replace"',
    'ID4: "edits" has no stack',
    'ID5: the area "all" is reserved for the reference',
    'ID5: "edits" is missing or not an object',
    'Checked 5 rules and 5 edits: 8 problems',
  ]);
});

test('--check refuses a catalog that is not an object', async () => {
  const r = await check(serviceFixture([]));
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines, ['the catalog is not an object of rules', 'Checked 0 rules and 0 edits: 1 problems']);
});

test('the service summary groups the mutants by area and lists apart those no gauge caught, those that did not build and those skipped for a stack', async () => {
  const fx = serviceFixture();
  const out = outDir();
  const io = quiet();
  const m = serviceMachine(fx, serviceBehaviour);
  assert.equal(await runService(fx, ['--stacks', 'nextjs,django', '--out', out], m, io), 0, io.text());
  const text = io.logs.join('\n');
  assert.match(text, /The reference passes every gauge in nextjs and django/);
  const area = (name) => text.split(new RegExp(`^Area ${name}\\b.*$`, 'm'))[1].split(/\n\n/)[0];
  assert.match(area('idempotency'), /nextjs\s+ID1\s+caught\s+caught\s+caught/);
  assert.match(area('idempotency'), /django\s+ID1\s+caught\s+caught\s+caught/);
  assert.match(area('validation'), /nextjs\s+ID2\s+let through\s+let through\s+caught/);
  assert.doesNotMatch(area('idempotency'), /ID2/);
  assert.match(text, /No gauge caught these mutants[^\n]*\n\s+django ID3 \(validation\): the limit is not enforced/);
  assert.match(text, /The build stopped these mutants[^\n]*: nextjs\/ID3/);
  assert.match(text, /Skipped, the rule has no edits for the stack: django\/ID2/);
});

test('service mode: a second run with the same --out skips the rows already written, and another experiment hash is refused', async () => {
  const fx = serviceFixture();
  const out = outDir();
  assert.equal(await runService(fx, ['--stacks', 'django', '--out', out], serviceMachine(fx, serviceBehaviour)), 0);
  const second = serviceMachine(fx, serviceBehaviour);
  const io = quiet();
  assert.equal(await runService(fx, ['--stacks', 'django', '--out', out], second, io), 0);
  assert.deepEqual(second.calls, []);
  assert.equal(io.logs.filter((l) => /taken from the earlier run/.test(l)).length, 3);
  const io2 = quiet();
  assert.equal(await main(['--catalog', 'service', '--stacks', 'django', '--out', out], { runCell: second.runCell, hash: () => 'h2', rulesDir: fx.rulesDir, ...io2 }), 1);
  assert.match(io2.errors.join('\n'), /different experiment hash/);
});

test('service mode: a reference that fails a gauge stops the run before any mutant', async () => {
  const fx = serviceFixture();
  const io = quiet();
  const m = serviceMachine(fx, (id, stack) => (id === 'reference' && stack === 'django' ? { built: true, failing: { hidden2: 1 } } : serviceBehaviour(id, stack)));
  assert.equal(await runService(fx, ['--stacks', 'nextjs,django', '--out', outDir()], m, io), 1);
  assert.deepEqual(m.calls, ['nextjs/reference', 'django/reference']);
  assert.match(io.errors.join('\n'), /PROBLEM reference django: hidden2 fails the reference/);
});

test('--catalog slots is the default: the same plan and the same rows as without the option, and the usage text documents the new options', async () => {
  const rowsOf = async (extra) => {
    const out = outDir();
    const m = fakeMachine(behaviour);
    assert.equal(await main(['--stacks', 'nextjs', '--slots', 'webhook', ...extra, '--out', out], { runCell: m.runCell, hash: () => 'h1', ...quiet() }), 0);
    return [m.calls, fs.readFileSync(path.join(out, 'rule-coverage.csv'), 'utf8')];
  };
  assert.deepEqual(await rowsOf(['--catalog', 'slots']), await rowsOf([]));
  const help = spawnSync(process.execPath, [SCRIPT, '--help'], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  assert.match(help.stdout, /--catalog slots\|service/);
  assert.match(help.stdout, /--check/);
});

// ---- --answers-scope: every answer of a campaign, replayed against the judge as it is now ---------------------------------------

const cartCode = (tag) => `# ${tag}\ndef parse_cart(body):\n    return None\n`;
const cartBlock = (tag) => block('core/cart.py', cartCode(tag));
const otherBlock = block('core/other.py', 'x = 1\n');
const idOf = (tag) => answerHash(cartCode(tag));
// RIGHT passes every gauge; the other tags behave as in the default behaviour (BROKEN does not build, JUDGEONLY only the judge sees).
const scopeBehaviour = (id, stack) => (id.startsWith('answer:') && id.includes('RIGHT') ? { built: true } : behaviour(id, stack));

// One kit campaign (django, cart) with a run for each case the scopes must tell apart.
function scopeCampaign() {
  return makeCampaign([
    { stack: 'django', slot: 'cart', run: 1, correct: 1, attempts: [cartBlock('JUDGEONLY')] }, // counted correct, the judge now fails it
    { stack: 'django', slot: 'cart', run: 2, correct: 1, attempts: [cartBlock('BROKEN'), cartBlock('RIGHT')] }, // first answer broken, final answer right
    { stack: 'django', slot: 'cart', run: 3, correct: 0, attempts: [cartBlock('OTHER'), otherBlock] }, // the last answer wrote no slot file: the final one is the first
    { stack: 'django', slot: 'cart', run: 4, correct: 0, attempts: [otherBlock, cartBlock('RIGHT')] }, // no slot file at first, right at the end: a wrong run that now passes
    { stack: 'django', slot: 'cart', run: 5, correct: 1 }, // no transcript
    { stack: 'django', slot: 'cart', arm: 'kit-tests.cart', run: 1, correct: 0, attempts: [otherBlock, otherBlock] }, // never wrote the slot file
    { stack: 'django', slot: 'cart', arm: 'kit-tests.cart', run: 2, correct: 1, attempts: [cartBlock('BROKEN')] },
    { stack: 'django', arm: 'bare', run: 1, correct: 1, attempts: ['whole service'] }, // not a kit run
    { stack: 'django', slot: 'ledger', run: 1, correct: 1, attempts: [block('core/ledger.py', '# RIGHT\ndef ledger_entries(a, b, c):\n    return []\n')] }, // another slot
  ]);
}
const readAnswerRuns = (out) => fs.readFileSync(path.join(out, 'answer-runs.csv'), 'utf8').trim().split('\n');
const scopeArgs = (dir, out, ...more) => ['--stacks', 'django', '--slots', 'cart', '--answers', dir, '--out', out, '--no-mutants', ...more];
const scopeDeps = (m, io) => ({ runCell: m.runCell, hash: () => 'h1', ...io });

test('all-first picks the first answer of every run, correct or not, and says why a run has none', () => {
  const found = collectCampaignAnswers(scopeCampaign(), undefined, 'all-first');
  const who = (a) => `${a.stack}/${a.slot}/${a.arm}/${a.run}/${a.attempt}`;
  assert.deepEqual(found.answers.map(who), ['django/cart/kit-bare/1/1', 'django/cart/kit-bare/2/1', 'django/cart/kit-bare/3/1', 'django/cart/kit-tests/2/1', 'django/ledger/kit-bare/1/1']);
  assert.equal(found.answers[1].content, cartCode('BROKEN'), 'the first answer of run 2, not the one that came after');
  assert.equal(found.unwritten.length, 2, 'run 4 and the first run of kit-tests wrote no slot file in their first answer');
  assert.equal(found.missing.length, 1);
  assert.deepEqual(found.runs.map((r) => r.state), ['replayed', 'replayed', 'replayed', 'unwritten', 'missing', 'unwritten', 'replayed', 'replayed']);
});

test('all-final picks, for each run, the last answer that wrote the slot file, as the harness leaves the workspace', () => {
  const found = collectCampaignAnswers(scopeCampaign(), undefined, 'all-final');
  const who = (a) => `${a.stack}/${a.slot}/${a.arm}/${a.run}/${a.attempt}`;
  assert.deepEqual(found.answers.map(who), ['django/cart/kit-bare/1/1', 'django/cart/kit-bare/2/2', 'django/cart/kit-bare/3/1', 'django/cart/kit-bare/4/2', 'django/cart/kit-tests/2/1', 'django/ledger/kit-bare/1/1']);
  assert.equal(found.answers[1].content, cartCode('RIGHT'), 'run 2: the second answer replaces the first');
  assert.equal(found.answers[2].content, cartCode('OTHER'), 'run 3: a later answer that writes no slot file leaves the earlier one in place');
  assert.equal(found.unwritten.length, 1, 'no answer of the first run of kit-tests wrote the slot file');
  assert.equal(found.missing.length, 1);
  assert.deepEqual(found.runs.find((r) => r.arm === 'kit-tests' && r.run === '1'), { stack: 'django', slot: 'cart', arm: 'kit-tests', run: '1', attempt: 2, campaign_correct: '0', answer_id: '', state: 'unwritten' }, 'the attempt of an unwritten run is its last attempt');
});

test('wrong-first stays the default scope: the same answers as collectWrongAnswers, with no answer-runs.csv', async () => {
  const dir = scopeCampaign();
  const old = collectWrongAnswers(dir);
  const found = collectCampaignAnswers(dir, undefined, 'wrong-first');
  assert.deepEqual(found.answers.map((a) => a.content), old.answers.map((a) => a.content));
  assert.equal(found.answers.length, 1, 'the wrong runs that wrote a slot file in their first answer; the correct runs are skipped');
  const run = async (extra) => {
    const out = outDir();
    const io = quiet();
    const m = fakeMachine(scopeBehaviour);
    assert.equal(await main(['--stacks', 'django', '--slots', 'cart', '--answers', dir, '--out', out, '--no-mutants', ...extra], scopeDeps(m, io)), 0, io.text());
    return { out, m, io };
  };
  const implicit = await run([]);
  const explicit = await run(['--answers-scope', 'wrong-first']);
  assert.deepEqual(implicit.m.calls, explicit.m.calls);
  assert.equal(fs.existsSync(path.join(implicit.out, 'answer-runs.csv')), false);
  assert.equal(fs.existsSync(path.join(explicit.out, 'answer-runs.csv')), false);
  assert.match(implicit.io.logs.join('\n'), /answers: 1 wrong first answers in the selected cells, 1 distinct \(in the whole campaign 2 wrote no slot file and 0 could not be read/);
  assert.match(implicit.io.logs.join('\n'), /Wrong first answers of the campaign, counted in runs/);
  assert.doesNotMatch(implicit.io.logs.join('\n'), /Campaign answers/);
});

test('--answers-scope all-final replays identical answers once with their multiplicity, and writes answer-runs.csv with one row per run', async () => {
  const dir = scopeCampaign();
  const out = outDir();
  const io = quiet();
  const m = fakeMachine(scopeBehaviour);
  assert.equal(await main(scopeArgs(dir, out, '--answers-scope', 'all-final'), scopeDeps(m, io)), 0, io.text());
  assert.equal(m.calls.length, 1 + 4, 'the reference and four distinct final answers: RIGHT stands for two runs');
  const rows = readCsv(out).filter((r) => r.kind === 'e04-answer');
  assert.deepEqual(rows.map((r) => [r.id, r.multiplicity]).sort(), [[idOf('BROKEN'), 1], [idOf('JUDGEONLY'), 1], [idOf('OTHER'), 1], [idOf('RIGHT'), 2]].sort());
  assert.equal(readCsv(out).filter((r) => r.kind === 'mutant').length, 0, '--no-mutants: the answers only');
  assert.equal(ANSWER_RUNS_HEADER, 'stack,slot,arm,run,attempt,campaign_correct,answer_id,state');
  assert.deepEqual(readAnswerRuns(out), [
    ANSWER_RUNS_HEADER,
    `django,cart,kit-bare,1,1,1,${idOf('JUDGEONLY')},replayed`,
    `django,cart,kit-bare,2,2,1,${idOf('RIGHT')},replayed`,
    `django,cart,kit-bare,3,1,0,${idOf('OTHER')},replayed`,
    `django,cart,kit-bare,4,2,0,${idOf('RIGHT')},replayed`,
    'django,cart,kit-bare,5,,1,,missing',
    'django,cart,kit-tests,1,2,0,,unwritten',
    `django,cart,kit-tests,2,1,1,${idOf('BROKEN')},replayed`,
  ]);
  assert.match(io.logs.join('\n'), /answers \(all-final\): 5 runs with a replayable answer in the selected cells, 4 distinct \(1 wrote no slot file and 1 could not be read: they are not replayed\)/);
});

test('--answers-scope all-first replays the first answer of every run, including those the campaign counted correct', async () => {
  const dir = scopeCampaign();
  const out = outDir();
  const io = quiet();
  const m = fakeMachine(scopeBehaviour);
  assert.equal(await main(scopeArgs(dir, out, '--answers-scope', 'all-first'), scopeDeps(m, io)), 0, io.text());
  assert.equal(m.calls.length, 1 + 3, 'the reference and three distinct first answers: BROKEN stands for two runs');
  assert.deepEqual(readCsv(out).filter((r) => r.kind === 'e04-answer').map((r) => [r.id, r.multiplicity]).sort(), [[idOf('BROKEN'), 2], [idOf('JUDGEONLY'), 1], [idOf('OTHER'), 1]].sort());
  assert.deepEqual(readAnswerRuns(out), [
    ANSWER_RUNS_HEADER,
    `django,cart,kit-bare,1,1,1,${idOf('JUDGEONLY')},replayed`,
    `django,cart,kit-bare,2,1,1,${idOf('BROKEN')},replayed`,
    `django,cart,kit-bare,3,1,0,${idOf('OTHER')},replayed`,
    'django,cart,kit-bare,4,1,0,,unwritten',
    'django,cart,kit-bare,5,,1,,missing',
    'django,cart,kit-tests,1,1,0,,unwritten',
    `django,cart,kit-tests,2,1,1,${idOf('BROKEN')},replayed`,
  ]);
});

test('the summary of a new scope counts, per stack, slot and arm, the correct runs that now fail the judge and the wrong runs that now pass it', async () => {
  const run = async (scope) => {
    const io = quiet();
    assert.equal(await main(scopeArgs(scopeCampaign(), outDir(), '--answers-scope', scope), scopeDeps(fakeMachine(scopeBehaviour), io)), 0, io.text());
    return io.logs.join('\n');
  };
  const final = await run('all-final');
  assert.match(final, /Campaign answers \(all-final\)/);
  assert.match(final, /stack\s+slot\s+arm\s+runs\s+campaign correct\s+correct now fail\s+of which build stops\s+campaign wrong\s+wrong now pass\s+not replayed\s+not judged yet/);
  assert.match(final, /django\s+cart\s+kit-bare\s+5\s+3\s+1\s+0\s+2\s+1\s+1\s+0\n/, 'run 1 now fails, run 2 passes, run 4 (wrong) passes, run 5 has no transcript');
  assert.match(final, /django\s+cart\s+kit-tests\s+2\s+1\s+1\s+1\s+1\s+0\s+1\s+0\n/, 'run 2 no longer builds, run 1 wrote no slot file');
  assert.doesNotMatch(final, /Wrong first answers of the campaign/);
  const first = await run('all-first');
  assert.match(first, /Campaign answers \(all-first\)/);
  assert.match(first, /django\s+cart\s+kit-bare\s+5\s+3\s+2\s+1\s+2\s+0\s+2\s+0\n/, 'run 2 first answer does not build; runs 4 and 5 are not replayed');
  assert.match(first, /django\s+cart\s+kit-tests\s+2\s+1\s+1\s+1\s+1\s+0\s+1\s+0\n/);
});

test('answer-runs.csv is written before the replays and resume replays only what is missing', async () => {
  const out = outDir();
  const io = quiet();
  const m = fakeMachine(scopeBehaviour, { stopAfter: 3 }); // the reference and two answers, then the machine goes away
  assert.equal(await main(scopeArgs(scopeCampaign(), out, '--answers-scope', 'all-final'), scopeDeps(m, io)), 1);
  const all = fs.readFileSync(path.join(out, 'answer-runs.csv'), 'utf8');
  assert.equal(all.trim().split('\n').length, 1 + 7);
  const again = quiet();
  const m2 = fakeMachine(scopeBehaviour);
  assert.equal(await main(scopeArgs(scopeCampaign(), out, '--answers-scope', 'all-final'), scopeDeps(m2, again)), 0, again.text());
  assert.equal(m2.calls.length, 2, 'resume: only the two answers the first run did not judge');
  assert.match(again.logs.join('\n'), /django\s+cart\s+kit-bare\s+5\s+3\s+1\s+0\s+2\s+1\s+1\s+0\n/);
  assert.equal(fs.readFileSync(path.join(out, 'answer-runs.csv'), 'utf8'), all, 'the same campaign gives the same answer-runs.csv');
  const third = quiet();
  const m3 = fakeMachine(scopeBehaviour);
  assert.equal(await main(scopeArgs(scopeCampaign(), out, '--answers-scope', 'all-final'), scopeDeps(m3, third)), 0);
  assert.deepEqual(m3.calls, [], 'resume: everything is already in rule-coverage.csv');
  assert.match(third.logs.join('\n'), /experiment hash after:  h1 \(unchanged\)/);
});

test('a run whose answer is not judged yet is counted under "not judged yet", never as passing or failing', async () => {
  const out = outDir();
  const io = quiet();
  const m = fakeMachine(scopeBehaviour, { stopAfter: 2 }); // the reference and one answer, then the machine goes away
  assert.equal(await main(scopeArgs(scopeCampaign(), out, '--answers-scope', 'all-final'), scopeDeps(m, io)), 1);
  const judged = readCsv(out).filter((r) => r.kind === 'e04-answer');
  assert.equal(judged.length, 1);
  const rows = [...io.logs.join('\n').matchAll(/^django\s+cart\s+(kit-bare|kit-tests)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)$/gm)].map((x) => x.slice(2).map(Number));
  assert.equal(rows.length, 2);
  const sum = (col) => rows.reduce((n, r) => n + r[col], 0);
  const [runs, correct, correctFail, , wrong, wrongPass, notReplayed, pending] = [0, 1, 2, 3, 4, 5, 6, 7].map(sum);
  assert.equal(runs, 7);
  assert.equal(notReplayed, 2, 'one run without a transcript and one that wrote no slot file');
  assert.equal(pending, 5 - judged[0].multiplicity, 'the replayable runs whose answer was not judged');
  assert.ok(correctFail + wrongPass <= judged[0].multiplicity, 'only the judged answer can make a run fail or pass');
  assert.equal(correct + wrong, runs);
});

test('answer-runs.csv and the summary of a new scope hold no path, no user name and no hidden test id', async () => {
  const out = outDir();
  const io = quiet();
  assert.equal(await main(scopeArgs(scopeCampaign(), out, '--answers-scope', 'all-final'), scopeDeps(fakeMachine(scopeBehaviour), io)), 0);
  const csv = fs.readFileSync(path.join(out, 'answer-runs.csv'), 'utf8');
  for (const secret of SECRETS) assert.ok(![csv, io.text()].join('\n').includes(secret), `leaked: ${secret}`);
  assert.ok(!csv.includes(os.tmpdir()), 'no path');
  assert.ok(!csv.includes(os.userInfo().username), 'no user name');
  assert.ok(!/[\\/]/.test(csv), 'no path separator at all');
});

test('--no-mutants replays the reference and the answers only, while --rules alone still narrows the mutants', async () => {
  const dir = scopeCampaign();
  const plain = fakeMachine(scopeBehaviour);
  assert.equal(await main(['--stacks', 'django', '--slots', 'cart', '--rules', 'C1', '--answers', dir, '--out', outDir()], scopeDeps(plain, quiet())), 0);
  assert.ok(plain.calls.includes('django/C1'), 'without --no-mutants the mutant is replayed');
  const out = outDir();
  const m = fakeMachine(scopeBehaviour);
  assert.equal(await main(['--stacks', 'django', '--slots', 'cart', '--rules', 'C1', '--answers', dir, '--no-mutants', '--out', out], scopeDeps(m, quiet())), 0);
  assert.equal(m.calls[0], 'django/reference', 'the reference control runs first');
  assert.ok(!m.calls.includes('django/C1'));
  assert.equal(m.calls.length, 1 + 1, 'the reference and the one distinct wrong first answer');
  assert.deepEqual([...new Set(readCsv(out).map((r) => r.kind))].sort(), ['e04-answer', 'reference']);
});

test('refused combinations: a scope without --answers, an unknown scope, --no-mutants without --answers, and both with --catalog service', async () => {
  const dir = scopeCampaign();
  const cases = [
    [['--out', outDir(), '--answers-scope', 'all-final'], /--answers-scope needs --answers/],
    [['--out', outDir(), '--answers', dir, '--answers-scope', 'everything'], /unknown --answers-scope "everything" \(wrong-first, all-first or all-final\)/],
    [['--out', outDir(), '--no-mutants'], /--no-mutants needs --answers/],
    [['--catalog', 'service', '--out', outDir(), '--answers-scope', 'all-first'], /--answers-scope does not apply with --catalog service/],
    [['--catalog', 'service', '--out', outDir(), '--no-mutants'], /--no-mutants does not apply with --catalog service/],
    [['--catalog', 'service', '--check', '--answers-scope', 'all-first'], /--answers-scope does not apply with --check/],
  ];
  for (const [args, re] of cases) {
    const io = quiet();
    const m = fakeMachine(scopeBehaviour);
    assert.equal(await main(args, scopeDeps(m, io)), 2, args.join(' '));
    assert.match(io.errors.join('\n'), re);
    assert.deepEqual(m.calls, []);
  }
});

test('the usage text documents --answers-scope and --no-mutants', () => {
  const help = spawnSync(process.execPath, [SCRIPT, '--help'], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  assert.match(help.stdout, /--answers-scope wrong-first\|all-first\|all-final/);
  assert.match(help.stdout, /--no-mutants/);
});
