#!/usr/bin/env node
// Rule coverage of the gauges (stage 1 of E11). No model. For each rule of the checkout task, the reference service is
// installed with ONE slot replaced by a mutant that lacks that rule (controls/mutants/), built, started on an empty
// database and judged by three gauges. With --answers, the distinct wrong first answers of a kit campaign are replayed
// the same way. The question: when a rule is missing, which gauge notices?
//
//   basic   the 4 basic checks (smoke)                      caught when at least one fails
//   public  the 12 public checks (smoke + public tests)     caught when at least one fails
//   judge   the two hidden suites (hidden + hidden2)        caught when at least one test fails
//
// Outside the experiment hash on purpose: it imports only from src/ and from controls/, and the hash is printed before and
// after. The install, build, start and judge step is the one of unfilled-slots.mjs (same functions, same order), with the
// slot file replaced by the mutant or the answer instead of by the unfilled stub.
//
// From bench/:  node controls/rule-coverage.mjs --stacks nextjs,django [--slots a,b] [--rules S1,W1]
//                                              [--answers results/<campaign>] --out results/<dir>
// Exit code: 0 everything ran; 1 the reference control failed, or a replay could not run for a machine reason, or the hash moved;
//            2 bad arguments or an unreadable --answers directory.
// No hidden test id, name or expected value is printed or written: only counts. --answers reads runs.csv and the transcripts,
// never metrics.json. Each row is appended to <out>/rule-coverage.csv as soon as its replay is judged; running again with
// the same --out keeps those rows and skips them.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { InfraError, ROOT, writeJson } from '../src/util.mjs';
import { applyChanges, createWorkspace, loadStack } from '../src/workspace.mjs';
import { parseAnswer } from '../src/protocol.mjs';
import { startApp } from '../src/runner.mjs';
import { experimentHash, judge } from '../src/judge.mjs';
import {
  ControlArgError, ControlResumeError, SUITE_NAMES, countsFromResults, defaultCatalog, notBuiltCounts, parseControlArgs,
} from './unfilled-slots.mjs';

export const MUTANTS_DIR = path.join(ROOT, 'controls', 'mutants');
export const ALL_SLOTS = 'all'; // the slot column of the reference control: no slot is replaced
export const KINDS = ['reference', 'mutant', 'e04-answer'];
export const OUTCOMES = ['caught', 'let through', 'build stops it'];
export const GAUGES = ['basic', 'public', 'judge'];
export const CSV_HEADER = 'stack,slot,kind,id,multiplicity,built,basic_passed,basic_total,basic_outcome,public_passed,public_total,public_outcome,hidden_passed,hidden_total,hidden2_passed,hidden2_total,judge_outcome,experiment_hash';
const CSV_COLUMNS = CSV_HEADER.split(',');
const TEXT_COLUMNS = new Set(['stack', 'slot', 'kind', 'id', 'experiment_hash', 'basic_outcome', 'public_outcome', 'judge_outcome']);

class RuleCoverageArgError extends Error {}

const USAGE = `Usage: node controls/rule-coverage.mjs --out DIR [--stacks a,b] [--slots a,b] [--rules S1,W1] [--answers DIR] [--runtime docker]
  --out      output folder under results/ (required); running again with the same folder continues where it stopped
  --stacks   default: every stack that has slots
  --slots    default: every slot of the stacks
  --rules    only these mutants (ids of controls/mutants/rules.json); it does not narrow the answers
  --answers  a kit campaign folder (runs.csv and runs/*/transcript.jsonl): its distinct wrong first answers are replayed too`;

const csvList = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);

// ---- the three gauges -----------------------------------------------------------------------------------------------

// What one gauge says about one replay. A gauge that ran no test says nothing, and that is an error, never "let through".
export function gaugeOutcome(built, passed, total) {
  if (!built) return 'build stops it';
  if (!total) throw new RangeError('a gauge ran no test, so it says nothing');
  return passed < total ? 'caught' : 'let through';
}

// The counts of the three gauges, from the counts per suite of the judge call.
export function gaugeCounts(counts) {
  return {
    basic: { passed: counts.smoke_passed, total: counts.smoke_total },
    public: { passed: counts.smoke_passed + counts.public_passed, total: counts.smoke_total + counts.public_total },
    judge: { passed: counts.hidden_passed + counts.hidden2_passed, total: counts.hidden_total + counts.hidden2_total },
  };
}

// One CSV row from a plan item and what the replay returned.
export function makeRow(item, { built, counts }, hash) {
  const g = gaugeCounts(counts);
  const outcome = (name) => gaugeOutcome(built, g[name].passed, g[name].total);
  return {
    stack: item.stack, slot: item.slot, kind: item.kind, id: item.id, multiplicity: item.multiplicity, built: built ? 1 : 0,
    basic_passed: g.basic.passed, basic_total: g.basic.total, basic_outcome: outcome('basic'),
    public_passed: g.public.passed, public_total: g.public.total, public_outcome: outcome('public'),
    hidden_passed: counts.hidden_passed, hidden_total: counts.hidden_total,
    hidden2_passed: counts.hidden2_passed, hidden2_total: counts.hidden2_total,
    judge_outcome: outcome('judge'),
    experiment_hash: hash,
  };
}

// The reference with zero rules removed must pass every gauge. One line per problem (empty: the reference is fine).
export function referenceProblems(row) {
  const who = `reference ${row.stack}`;
  if (!row.built) return [`${who}: did not build or start, so no gauge can be read`];
  const problems = [];
  for (const [name, passed, total] of [
    ['basic', row.basic_passed, row.basic_total], ['public', row.public_passed, row.public_total],
    ['hidden', row.hidden_passed, row.hidden_total], ['hidden2', row.hidden2_passed, row.hidden2_total],
  ]) {
    if (!total) problems.push(`${who}: no ${name} test ran`);
    else if (passed < total) problems.push(`${who}: ${name} fails the reference (${passed}/${total})`);
  }
  return problems;
}

// ---- the CSV and the resume ----------------------------------------------------------------------------------------

export const toCsvRow = (r) => CSV_COLUMNS.map((c) => String(r[c])).join(',');
export const toCsv = (rows) => [CSV_HEADER, ...rows.map(toCsvRow)].join('\n') + '\n';

// Reads the CSV this script writes. Throws ControlResumeError on another header or a damaged row.
export function parseCsv(text) {
  const lines = text.split(/\r?\n/);
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  if (!lines.length) return [];
  if (lines[0].trim() !== CSV_HEADER) throw new ControlResumeError('the existing CSV has another header, so it is not the output of this control');
  return lines.slice(1).map((line, i) => {
    const fail = (why) => new ControlResumeError(`the existing CSV has a damaged row at line ${i + 2} (${why})`);
    const parts = line.trim().split(',');
    if (parts.length !== CSV_COLUMNS.length) throw fail(`${parts.length} columns, expected ${CSV_COLUMNS.length}`);
    const out = {};
    CSV_COLUMNS.forEach((c, j) => {
      if (TEXT_COLUMNS.has(c)) out[c] = parts[j];
      else {
        out[c] = Number(parts[j]);
        if (parts[j] === '' || !Number.isInteger(out[c]) || out[c] < 0) throw fail(`${c} is not a count`);
      }
    });
    if (!KINDS.includes(out.kind)) throw fail('kind is not reference, mutant or e04-answer');
    if (out.built !== 0 && out.built !== 1) throw fail('built is not 0 or 1');
    for (const g of GAUGES) if (!OUTCOMES.includes(out[`${g}_outcome`])) throw fail(`${g}_outcome is not a known outcome`);
    return out;
  });
}

export const rowKey = (r) => `${r.stack}/${r.slot}/${r.kind}/${r.id}`;

// The resume decision, pure: which rows are kept, which replays are skipped and which are left to run. A row from another
// experiment hash is refused: a control cannot mix two instruments. A reference row that failed is run again (the
// machine may have been the cause); every other row, whatever its outcome, is a finished replay.
export function resumeState(plan, csvText, hash) {
  const parsed = csvText ? parseCsv(csvText) : [];
  const other = parsed.filter((r) => r.experiment_hash !== hash);
  if (other.length) {
    throw new ControlResumeError(`the existing CSV holds rows with a different experiment hash (${[...new Set(other.map(rowKey))].join(', ')}), so a control cannot mix two instruments. Use a new --out folder.`);
  }
  const latest = new Map(parsed.map((r) => [rowKey(r), r])); // a later row for the same replay replaces an earlier one
  const finished = (item) => {
    const row = latest.get(rowKey(item));
    return Boolean(row) && !(row.kind === 'reference' && referenceProblems(row).length);
  };
  return {
    rows: [...latest.values()],
    skipped: plan.filter(finished),
    todo: plan.filter((p) => !finished(p)),
    needsHeader: !csvText || !csvText.trim(),
    endsWithNewline: !csvText || csvText.endsWith('\n'),
  };
}

// ---- the mutants ---------------------------------------------------------------------------------------------------

export function loadRules(dir = MUTANTS_DIR) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'rules.json'), 'utf8'));
}

export const mutantFile = (dir, stack, slot, rule, slotFile) => path.join(dir, stack, slot, `${rule}${path.extname(slotFile)}`);

// One plan item per mutant of a selected stack and slot, in the order of rules.json. A rule that names a stack but has
// no file there is a bug of the mutant set and stops the run before anything is built.
export function mutantItems({ rules, cells, ruleIds = null, dir = MUTANTS_DIR, slotFileOf }) {
  const items = [];
  for (const { stack, slot } of cells) {
    for (const [rule, info] of Object.entries(rules)) {
      if (info.slot !== slot || !info.stacks.includes(stack) || (ruleIds && !ruleIds.includes(rule))) continue;
      const file = mutantFile(dir, stack, slot, rule, slotFileOf(stack, slot));
      if (!fs.existsSync(file)) throw new Error(`rules.json lists ${rule} for ${stack} but ${path.relative(ROOT, file)} does not exist`);
      items.push({ stack, slot, kind: 'mutant', id: rule, multiplicity: 1, content: fs.readFileSync(file, 'utf8') });
    }
  }
  return items;
}

// ---- the wrong answers of a campaign ---------------------------------------------------------------------------------

// The content of the slot file as the harness applies an answer: the same parser (blocks "<<<FILE", the "```FILE"
// variant and a fence inside the block) and the same writer (only the slot file is writable). null when the answer
// writes no slot file (a block that never closes, another path, an unsafe path).
export function extractSlotContent(answerText, slotFile, readOnly = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ofb-rule-coverage-'));
  try {
    const applied = applyChanges(dir, parseAnswer(answerText), { readOnly, writable: [slotFile] });
    return applied.written.includes(slotFile) ? fs.readFileSync(path.join(dir, slotFile), 'utf8') : null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export const answerHash = (content) => crypto.createHash('sha256').update(content).digest('hex').slice(0, 12);

function readRunsCsv(file) {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((v, i) => [cols[i], v])));
}

const stackSlotInfo = {
  slotFile: (stack, slot) => loadStack(stack).kit?.slots?.[slot],
  readOnly: (stack) => loadStack(stack).readOnly || [],
};

// The first answer of every run of a kit campaign whose `correct` is not 1, with the content of its slot file.
// Reads runs.csv and the transcripts, never metrics.json. `unwritten` are answers that wrote no slot file, `missing` are
// runs whose transcript or slot cannot be read: both are counted and not replayed.
export function collectWrongAnswers(resultsDir, info = stackSlotInfo) {
  const answers = [];
  const unwritten = [];
  const missing = [];
  for (const run of readRunsCsv(path.join(resultsDir, 'runs.csv'))) {
    if (!run.slot || run.correct === '1') continue;
    const who = { stack: run.stack, slot: run.slot, run: run.run };
    const slotFile = info.slotFile(run.stack, run.slot);
    const transcript = path.join(resultsDir, 'runs', `${run.stack}__${run.arm}__${run.run}`, 'transcript.jsonl');
    let text;
    try {
      text = JSON.parse(fs.readFileSync(transcript, 'utf8').split('\n')[0]).answer?.content;
    } catch {
      text = undefined;
    }
    if (!slotFile || typeof text !== 'string') { missing.push(who); continue; }
    const content = extractSlotContent(text, slotFile, info.readOnly(run.stack));
    if (content === null) unwritten.push(who);
    else answers.push({ ...who, content });
  }
  return { answers, unwritten, missing };
}

// Identical contents of one stack and slot become one replay with its multiplicity (the number of runs it stands for).
export function groupAnswers(answers) {
  const groups = new Map();
  for (const a of answers) {
    const id = answerHash(a.content);
    const key = `${a.stack}/${a.slot}/${id}`;
    const group = groups.get(key) ?? { stack: a.stack, slot: a.slot, kind: 'e04-answer', id, multiplicity: 0, content: a.content };
    group.multiplicity += 1;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.stack.localeCompare(b.stack) || a.slot.localeCompare(b.slot) || a.id.localeCompare(b.id));
}

// ---- the replay ----------------------------------------------------------------------------------------------------

// The real replay of one plan item, with the steps of unfilled-slots.mjs: the reference installed, the slot file replaced
// (here by the mutant or the answer; the reference control replaces nothing), built, started, judged by the four suites,
// stopped. Returns { built, counts } with no test id or name. Throws InfraError on a machine problem.
export function makeRunCell({ startApp: start = startApp, createWorkspace: create = createWorkspace, judge: judgeFn = judge, loadStack: load = loadStack, log = console.log } = {}) {
  return async (item, { out, runtime }) => {
    const stack = load(item.stack);
    const dir = path.join(out, item.stack, item.kind === 'reference' ? '_reference' : item.slot, item.id);
    try {
      const workspace = create(stack, path.join(dir, 'workspace'), { overlay: 'gold' });
      if (item.content !== null) fs.writeFileSync(path.join(workspace, stack.kit.slots[item.slot]), item.content);
      log(`[${item.stack}/${item.slot}/${item.id}] building and starting (${runtime})...`);
      const app = await start(stack, workspace, { runtime, workDir: path.join(dir, 'app') }); // throws InfraError
      if (!app.ok) {
        log(`[${item.stack}/${item.slot}/${item.id}] did not ${app.phase}`);
        fs.writeFileSync(path.join(dir, 'build-output.txt'), String(app.output || ''));
        return { built: false, counts: notBuiltCounts() };
      }
      try {
        await app.psp.reset();
        return { built: true, counts: countsFromResults(await judgeFn(app.baseUrl, app.psp, SUITE_NAMES)) };
      } finally {
        await app.stop();
      }
    } finally {
      for (const d of ['workspace', 'app']) fs.rmSync(path.join(dir, d), { recursive: true, force: true }); // a long control must not grow
    }
  };
}

// ---- the summary ---------------------------------------------------------------------------------------------------

const pad = (cols, width) => cols.map((c, i) => String(c).padEnd(width[i])).join('  ').trimEnd();
function table(head, lines) {
  const width = head.map((h, i) => Math.max(h.length, ...lines.map((l) => String(l[i]).length)));
  return [pad(head, width), ...lines.map((l) => pad(l, width))].join('\n');
}

// A mutant that every gauge lets through, the hidden judge included.
export const invisibleMutants = (rows) => rows.filter((r) => r.kind === 'mutant' && r.built && GAUGES.every((g) => r[`${g}_outcome`] === 'let through'));

export function formatSummary(rows, rules) {
  const order = Object.keys(rules);
  const mutants = rows.filter((r) => r.kind === 'mutant')
    .sort((a, b) => a.stack.localeCompare(b.stack) || order.indexOf(a.id) - order.indexOf(b.id));
  const out = [];
  if (mutants.length) {
    out.push('Rule coverage: which gauge caught each mutant (basic = 4 checks, public = 12 checks, judge = both hidden suites)');
    out.push(table(['stack', 'rule', 'slot', 'basic', 'public', 'judge'], mutants.map((r) => [r.stack, r.id, r.slot, r.basic_outcome, r.public_outcome, r.judge_outcome])));
    out.push('');
    out.push('The judge cannot see it (every gauge lets the mutant through):');
    const hidden = invisibleMutants(rows);
    out.push(hidden.length ? hidden.map((r) => `  ${r.stack} ${r.id} (${r.slot}): ${rules[r.id]?.description ?? ''}`.trimEnd()).join('\n') : '  (none)');
    const stopped = mutants.filter((r) => !r.built);
    if (stopped.length) out.push('', `The build stopped these mutants (a mutant is meant to build: read build-output.txt): ${stopped.map((r) => `${r.stack}/${r.id}`).join(', ')}`);
  }
  const answers = rows.filter((r) => r.kind === 'e04-answer');
  if (answers.length) {
    const cells = new Map();
    for (const r of answers) {
      const key = `${r.stack}/${r.slot}`;
      const c = cells.get(key) ?? { stack: r.stack, slot: r.slot, distinct: 0, runs: 0, buildStops: 0, basic: 0, public: 0, judge: 0, publicMissed: 0, noneCaught: 0 };
      c.distinct += 1;
      c.runs += r.multiplicity;
      if (!r.built) c.buildStops += r.multiplicity;
      else {
        for (const g of GAUGES) if (r[`${g}_outcome`] === 'caught') c[g] += r.multiplicity;
        if (r.public_outcome === 'let through' && r.judge_outcome === 'caught') c.publicMissed += r.multiplicity;
        if (GAUGES.every((g) => r[`${g}_outcome`] === 'let through')) c.noneCaught += r.multiplicity;
      }
      cells.set(key, c);
    }
    out.push('', 'Wrong first answers of the campaign, counted in runs: which gauge caught them');
    out.push(table(
      ['stack', 'slot', 'runs', 'distinct', 'build stops', 'basic', 'public', 'judge', 'public misses, judge catches', 'no gauge catches'],
      [...cells.values()].sort((a, b) => a.stack.localeCompare(b.stack) || a.slot.localeCompare(b.slot))
        .map((c) => [c.stack, c.slot, c.runs, c.distinct, c.buildStops, c.basic, c.public, c.judge, c.publicMissed, c.noneCaught]),
    ));
  }
  return out.join('\n');
}

// ---- the command line ----------------------------------------------------------------------------------------------

// Validates the command line before anything is built. Stacks, slots and --out (and the refusal of a folder inside a
// hashed folder) are checked by parseControlArgs of unfilled-slots.mjs. Throws RuleCoverageArgError.
export function parseCoverageArgs(argv, { catalog = defaultCatalog(), rules = loadRules() } = {}) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        stacks: { type: 'string' }, slots: { type: 'string' }, rules: { type: 'string' }, answers: { type: 'string' }, out: { type: 'string' },
        runtime: { type: 'string', default: 'docker' }, help: { type: 'boolean', short: 'h' },
      },
    }));
  } catch (e) {
    throw new RuleCoverageArgError(`${e.message}\n${USAGE}`);
  }
  if (values.help) return { help: true };
  if (values.out === undefined) throw new RuleCoverageArgError(`--out is required\n${USAGE}`);
  const forward = ['--out', values.out, '--runtime', values.runtime];
  for (const name of ['stacks', 'slots']) if (values[name] !== undefined) forward.push(`--${name}`, values[name]);
  let base;
  try {
    base = parseControlArgs(forward, catalog);
  } catch (e) {
    if (e instanceof ControlArgError) throw new RuleCoverageArgError(e.message);
    throw e;
  }
  let ruleIds = null;
  if (values.rules !== undefined) {
    ruleIds = csvList(values.rules);
    if (!ruleIds.length) throw new RuleCoverageArgError('no rules selected');
    for (const id of ruleIds) if (!rules[id]) throw new RuleCoverageArgError(`unknown rule "${id}" (known: ${Object.keys(rules).join(', ')})`);
  }
  let answers = null;
  if (values.answers !== undefined) {
    answers = path.resolve(values.answers);
    if (!fs.existsSync(path.join(answers, 'runs.csv'))) throw new RuleCoverageArgError(`--answers ${values.answers} has no runs.csv`);
  }
  return { cells: base.plan, stacks: [...new Set(base.plan.map((c) => c.stack))], out: base.out, runtime: base.runtime, ruleIds, answers };
}

export async function main(argv, deps = {}) {
  const { runCell = makeRunCell(), hash: hashOf = experimentHash, log = console.log, error = console.error, catalog, rulesDir = MUTANTS_DIR, slotFileOf = stackSlotInfo.slotFile, answerInfo = stackSlotInfo } = deps;
  let args;
  let rules;
  try {
    rules = loadRules(rulesDir);
    args = parseCoverageArgs(argv, { catalog: catalog ?? defaultCatalog(), rules });
  } catch (e) {
    if (!(e instanceof RuleCoverageArgError)) throw e;
    error(`Error: ${e.message}`);
    return 2;
  }
  if (args.help) {
    log(USAGE);
    return 0;
  }
  let mutants;
  let answers = [];
  try {
    mutants = mutantItems({ rules, cells: args.cells, ruleIds: args.ruleIds, dir: rulesDir, slotFileOf });
    if (args.answers) {
      const found = collectWrongAnswers(args.answers, answerInfo);
      const wanted = new Set(args.cells.map((c) => `${c.stack}/${c.slot}`));
      const selected = found.answers.filter((a) => wanted.has(`${a.stack}/${a.slot}`));
      answers = groupAnswers(selected);
      log(`answers: ${selected.length} wrong first answers in the selected cells, ${answers.length} distinct (in the whole campaign ${found.unwritten.length} wrote no slot file and ${found.missing.length} could not be read: they are not replayed)`);
    }
  } catch (e) {
    error(`Error: ${e.message}`);
    return 2;
  }
  const references = args.stacks.map((stack) => ({ stack, slot: ALL_SLOTS, kind: 'reference', id: 'reference', multiplicity: 1, content: null }));
  const plan = [...references, ...mutants, ...answers];

  const hashBefore = await hashOf();
  log(`experiment hash before: ${hashBefore}`);
  const csvFile = path.join(args.out, 'rule-coverage.csv');
  let state;
  try {
    state = resumeState(plan, fs.existsSync(csvFile) ? fs.readFileSync(csvFile, 'utf8') : null, hashBefore);
  } catch (e) {
    if (!(e instanceof ControlResumeError)) throw e;
    error(`Error: ${csvFile}: ${e.message}`);
    return 1;
  }
  fs.mkdirSync(args.out, { recursive: true });
  if (state.needsHeader) fs.writeFileSync(csvFile, `${CSV_HEADER}\n`);
  else if (!state.endsWithNewline) fs.appendFileSync(csvFile, '\n');
  for (const item of state.skipped) log(`[${item.stack}/${item.slot}/${item.id}] taken from the earlier run (already in rule-coverage.csv)`);

  const rows = new Map(state.rows.map((r) => [rowKey(r), r]));
  const replay = async (item) => {
    const row = makeRow(item, await runCell(item, { out: args.out, runtime: args.runtime }), hashBefore);
    fs.appendFileSync(csvFile, `${toCsvRow(row)}\n`); // one row as soon as the replay is judged: a kill loses at most the replay in progress
    rows.set(rowKey(row), row);
    return row;
  };
  const referenceRow = (stack) => rows.get(`${stack}/${ALL_SLOTS}/reference/reference`);
  const problems = [];
  let machineError = null;
  try {
    for (const item of state.todo.filter((i) => i.kind === 'reference')) await replay(item);
    for (const stack of args.stacks) problems.push(...referenceProblems(referenceRow(stack)));
    if (!problems.length) for (const item of state.todo.filter((i) => i.kind !== 'reference')) await replay(item);
  } catch (e) {
    machineError = e;
  }

  const all = [...rows.values()];
  if (all.length) writeJson(path.join(args.out, 'meta.json'), { control: 'rule-coverage', date: new Date().toISOString(), runtime: args.runtime, hash: hashBefore, rows: all.length });
  let code = 0;
  if (problems.length) {
    for (const p of problems) error(`PROBLEM ${p}`);
    error('The reference does not pass every gauge, so nothing else can be read. No mutant or answer was replayed.');
    code = 1;
  } else if (args.stacks.every(referenceRow)) {
    const summary = formatSummary(all.filter((r) => r.kind !== 'reference'), rules);
    log(`\nThe reference passes every gauge in ${args.stacks.join(' and ')}.${summary ? `\n\n${summary}` : ''}`);
  }
  if (machineError) {
    const kind = machineError instanceof InfraError ? `environment error (${machineError.kind})` : 'unexpected error';
    error(`${kind}: ${String(machineError.message).split(/\r?\n/)[0]}; the control stopped, run it again with the same --out to continue`);
    code = 1;
  }
  const hashAfter = await hashOf();
  if (hashAfter !== hashBefore) {
    error(`PROBLEM the experiment hash changed during the control (before ${hashBefore}, after ${hashAfter}): something wrote into a hashed folder`);
    code = 1;
  }
  log(`experiment hash after:  ${hashAfter}${hashAfter === hashBefore ? ' (unchanged)' : ' (CHANGED)'}`);
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(`Error: ${e.message}`); process.exit(2); });
}
