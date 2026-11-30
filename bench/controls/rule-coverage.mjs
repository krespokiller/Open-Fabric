#!/usr/bin/env node
// Rule coverage of the gauges (stage 1 of E11). No model. For each rule of the checkout task, the reference service is
// installed with ONE slot replaced by a mutant that lacks that rule (controls/mutants/), built, started on an empty
// database and judged by three gauges. With --answers, the distinct wrong first answers of a kit campaign are replayed
// the same way. The question: when a rule is missing, which gauge notices?
//
// --answers-scope widens what --answers replays (--answers-scope needs --answers):
//   wrong-first  (default) the first answer of every run the campaign did not count correct
//   all-first    the first answer of every run
//   all-final    the answer the run's result rests on: the harness applies the answers of a run one after the other to the
//                same workspace, and only the slot file can change, so the final slot file is the one written by the LAST
//                attempt whose answer wrote it (an attempt that writes nothing leaves the earlier file in place). A run no
//                attempt of which wrote the slot file ends on the unfilled stub: it is counted as "unwritten".
// With all-first and all-final, <out>/answer-runs.csv has one row per run (stack,slot,arm,run,attempt,campaign_correct,
// answer_id,state) and the summary counts, per stack, slot and arm, the runs the campaign counted correct that the judge
// now fails. state is replayed, unwritten (the answer wrote no slot file) or missing (no readable transcript); a run that
// was not replayed is counted apart, never as passing or failing. --no-mutants (needs --answers) replays the answers only;
// the reference control still runs first.
//
//   basic   the 4 basic checks (smoke)                      caught when at least one fails
//   public  the 12 public checks (smoke + public tests)     caught when at least one fails
//   judge   the two hidden suites (hidden + hidden2)        caught when at least one test fails
//
// Outside the experiment hash on purpose: it imports only from src/ and from controls/, and the hash is printed before and
// after. The install, build, start and judge step is the one of unfilled-slots.mjs (same functions, same order), with the
// slot file replaced by the mutant or the answer instead of by the unfilled stub.
//
// A second catalog measures the rules that live OUTSIDE the slots (--catalog service). A mutant there is a set of exact text
// edits (controls/mutants/service-rules.json) applied to any non-slot file of the installed reference: the reference is
// installed with no slot replaced, each edit must find its text exactly once (a miss stops the run, never a silent no-op),
// and a slot file is refused. The area of the rule goes in the slot column of the CSV. --check validates that catalog against
// the gold files, with no Docker and no model.
//
// From bench/:  node controls/rule-coverage.mjs --stacks nextjs,django [--slots a,b] [--rules S1,W1]
//                                              [--answers results/<campaign>] --out results/<dir>
//               node controls/rule-coverage.mjs --stacks nextjs,django --answers results/<campaign>
//                                              --answers-scope all-final --no-mutants --out results/<dir>
//               node controls/rule-coverage.mjs --catalog service --stacks nextjs,django [--rules ID1] --out results/<dir>
//               node controls/rule-coverage.mjs --catalog service --check
// Exit code: 0 everything ran; 1 the reference control failed, or a replay could not run for a machine reason (a service edit
//            that does not apply counts), or the hash moved, or --check found a problem;
//            2 bad arguments or an unreadable --answers directory.
// No hidden test id, name or expected value is printed or written: only counts. --answers reads runs.csv and the transcripts,
// never metrics.json. Each row is appended to <out>/rule-coverage.csv as soon as its replay is judged; running again with
// the same --out keeps those rows and skips them (answer-runs.csv is derived from the campaign and written again each time).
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

export const ANSWER_SCOPES = ['wrong-first', 'all-first', 'all-final'];
export const ANSWER_RUNS_HEADER = 'stack,slot,arm,run,attempt,campaign_correct,answer_id,state';
export const ANSWER_STATES = ['replayed', 'unwritten', 'missing'];

const USAGE = `Usage: node controls/rule-coverage.mjs --out DIR [--catalog slots|service] [--stacks a,b] [--slots a,b] [--rules S1,W1] [--answers DIR]
                                         [--answers-scope wrong-first|all-first|all-final] [--no-mutants] [--runtime docker]
       node controls/rule-coverage.mjs --catalog service --check
  --out      output folder under results/ (required, except with --check); running again with the same folder continues where it stopped
  --catalog  slots|service. slots (default): one slot file replaced by a mutant. service: exact text edits to non-slot files of the
             installed reference (controls/mutants/service-rules.json); the area of the rule goes in the slot column
  --stacks   default: every stack that has slots
  --slots    default: every slot of the stacks (not with --catalog service)
  --rules    only these mutants (ids of controls/mutants/rules.json, or of service-rules.json with --catalog service); it does not narrow the answers
  --answers  a kit campaign folder (runs.csv and runs/*/transcript.jsonl): its distinct wrong first answers are replayed too (not with --catalog service)
  --answers-scope  which answers --answers replays (needs --answers; not with --catalog service). wrong-first (default): the first answer of the
             runs the campaign did not count correct. all-first: the first answer of every run. all-final: the answer each run ended on (the last
             attempt that wrote the slot file). The last two also write <out>/answer-runs.csv and count the correct runs that now fail the judge
  --no-mutants  replay the reference and the answers only (needs --answers; not with --catalog service)
  --check    with --catalog service: validate the whole service catalog against the gold files (no Docker, no model); one line per problem, then a count; exit 1 if any`;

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

// ---- the service catalog (rules outside the slots) -----------------------------------------------------------------------

export const SERVICE_RULES_FILE = 'service-rules.json';
export const CATALOGS = ['slots', 'service'];

// A service edit that cannot be applied: a bug of the catalog, never a machine problem.
export class CatalogEditError extends Error {}

export function loadServiceRules(dir = MUTANTS_DIR) {
  return JSON.parse(fs.readFileSync(path.join(dir, SERVICE_RULES_FILE), 'utf8'));
}

const occurrences = (text, find) => (find === '' ? 0 : text.split(find).length - 1);

// The slot files of a stack, as the harness knows them.
const stackSlotFiles = (stack) => Object.values(loadStack(stack).kit?.slots ?? {});
const sameFile = (a, b) => path.posix.normalize(String(a).replace(/\\/g, '/')) === path.posix.normalize(String(b).replace(/\\/g, '/'));

// One plan item per rule and selected stack that has edits, in the order of the catalog; a rule with no edits for a stack is
// listed apart as skipped.
export function serviceItems({ rules, stacks, ruleIds = null }) {
  const items = [];
  const skipped = [];
  for (const stack of stacks) {
    for (const [rule, info] of Object.entries(rules)) {
      if (ruleIds && !ruleIds.includes(rule)) continue;
      const edits = info.edits?.[stack];
      if (!edits) skipped.push({ stack, id: rule });
      else items.push({ stack, slot: info.area, kind: 'mutant', id: rule, multiplicity: 1, content: null, edits });
    }
  }
  return { items, skipped };
}

// Applies the edits to the installed copy, in order. Each "find" must occur exactly once in the file as it is at that
// moment; a missing file, a slot file or a path outside the workspace stops the item. `who` names rule and stack.
export function applyEdits(workspace, edits, who, slotFiles = new Set()) {
  const root = path.resolve(workspace);
  for (const { file, find, replace } of edits) {
    const target = path.resolve(root, file);
    if (path.relative(root, target).startsWith('..') || path.isAbsolute(path.relative(root, target))) throw new CatalogEditError(`${who}: ${file} is outside the workspace`);
    if ([...slotFiles].some((s) => sameFile(s, file))) throw new CatalogEditError(`${who}: ${file} is a slot file, and slots are measured by the slot catalog`);
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) throw new CatalogEditError(`${who}: ${file} does not exist in the installed reference`);
    const text = fs.readFileSync(target, 'utf8');
    const n = occurrences(text, find);
    if (n !== 1) throw new CatalogEditError(`${who}: "find" occurs ${n} times in ${file}, expected exactly once`);
    fs.writeFileSync(target, text.replace(find, () => replace)); // a function: "$&" in the replacement stays literal
  }
}

// Validates the whole service catalog against the gold files. One line per problem (empty: the catalog is fine) and the
// number of edits looked at. `edits` of one file are followed in order, as applyEdits applies them.
export function checkServiceCatalog(rules, { slotRules = {}, goldDir, slotFilesOf = stackSlotFiles, stacks }) {
  const problems = [];
  let edits = 0;
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) return { problems: ['the catalog is not an object of rules'], rules: 0, edits };
  const text = (v) => typeof v === 'string' && v.trim() !== '';
  for (const [id, info] of Object.entries(rules)) {
    if (slotRules[id]) problems.push(`${id}: the id is also a rule of the slot catalog`);
    if (!info || typeof info !== 'object' || Array.isArray(info)) { problems.push(`${id}: the rule is not an object`); continue; }
    for (const field of ['area', 'description', 'task']) if (!text(info[field])) problems.push(`${id}: "${field}" is missing or not a text`);
    if (info.note !== undefined && typeof info.note !== 'string') problems.push(`${id}: "note" is not a text`);
    if (info.area === ALL_SLOTS) problems.push(`${id}: the area "${ALL_SLOTS}" is reserved for the reference`);
    if (!info.edits || typeof info.edits !== 'object' || Array.isArray(info.edits)) { problems.push(`${id}: "edits" is missing or not an object`); continue; }
    if (!Object.keys(info.edits).length) problems.push(`${id}: "edits" has no stack`);
    for (const [stack, list] of Object.entries(info.edits)) {
      if (!Array.isArray(list)) { problems.push(`${id} ${stack}: edits is not a list`); continue; }
      edits += list.length;
      if (!stacks.includes(stack)) { problems.push(`${id} ${stack}: unknown stack (stacks with slots: ${stacks.join(', ')})`); continue; }
      if (!list.length) { problems.push(`${id} ${stack}: no edits`); continue; }
      const slotFiles = slotFilesOf(stack);
      const current = new Map(); // file -> the text after the edits so far
      list.forEach((e, i) => {
        if (!e || !text(e.file) || typeof e.find !== 'string' || typeof e.replace !== 'string') { problems.push(`${id} ${stack} edit ${i + 1}: needs text "file", "find" and "replace"`); return; }
        const who = `${id} ${stack} ${e.file}`;
        if (path.posix.isAbsolute(e.file.replace(/\\/g, '/')) || path.isAbsolute(e.file) || path.posix.normalize(e.file.replace(/\\/g, '/')).startsWith('..')) { problems.push(`${who}: the path is not inside the gold`); return; }
        if (slotFiles.some((s) => sameFile(s, e.file))) { problems.push(`${who}: it is a slot file, and slots are measured by the slot catalog`); return; }
        const gold = path.join(goldDir(stack), e.file);
        if (!current.has(e.file)) {
          if (!fs.existsSync(gold) || !fs.statSync(gold).isFile()) { problems.push(`${who}: the file does not exist in the gold`); return; }
          current.set(e.file, fs.readFileSync(gold, 'utf8'));
        }
        const n = occurrences(current.get(e.file), e.find);
        if (n !== 1) problems.push(`${who}: "find" occurs ${n} times, expected exactly once`);
        else current.set(e.file, current.get(e.file).replace(e.find, () => e.replace));
        if (e.replace === e.find) problems.push(`${who}: "replace" is the same as "find"`);
      });
    }
  }
  return { problems, rules: Object.keys(rules).length, edits };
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

// The answers of one run, in order, from its transcript: one line per attempt, { attempt, messages, answer: { content } }.
// Only the first line is read unless `all`. Throws when a line has no answer text or the transcript has no line.
function readTranscriptAnswers(file, all) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const picked = all ? lines.filter((l) => l.trim()) : lines.slice(0, 1);
  if (!picked.length) throw new Error('the transcript has no attempt');
  return picked.map((line, i) => {
    const entry = JSON.parse(line);
    if (typeof entry.answer?.content !== 'string') throw new Error('an attempt has no answer text');
    return { attempt: Number.isInteger(entry.attempt) ? entry.attempt : i + 1, text: entry.answer.content };
  });
}

// runs.csv names the arm with its slot ("kit-bare.cart"); the arm of the experiment is the part before it.
const armOf = (run) => (run.arm.endsWith(`.${run.slot}`) ? run.arm.slice(0, -run.slot.length - 1) : run.arm);

// The answers of a kit campaign, with the content of the slot file each one writes. `scope` says which: wrong-first (the
// first answer of every run whose `correct` is not 1), all-first (the first answer of every run) or all-final (the last
// answer of each run that wrote the slot file: the harness applies the answers of a run one after the other to one
// workspace, so that file is what the final judgement saw). Reads runs.csv and the transcripts, never metrics.json.
// `answers` are the replayable ones, `unwritten` the runs whose answers wrote no slot file, `missing` the runs whose
// transcript or slot cannot be read: the last two are counted and not replayed. `runs` has one row per run of the scope,
// in the columns of answer-runs.csv (attempt is "" for a missing run, answer_id "" unless the state is replayed).
export function collectCampaignAnswers(resultsDir, info = stackSlotInfo, scope = 'wrong-first') {
  if (!ANSWER_SCOPES.includes(scope)) throw new RangeError(`unknown answers scope "${scope}"`);
  const answers = [];
  const unwritten = [];
  const missing = [];
  const runs = [];
  for (const run of readRunsCsv(path.join(resultsDir, 'runs.csv'))) {
    if (!run.slot || (scope === 'wrong-first' && run.correct === '1')) continue;
    const who = { stack: run.stack, slot: run.slot, run: run.run };
    const row = { ...who, arm: armOf(run), attempt: '', campaign_correct: run.correct ?? '', answer_id: '', state: 'missing' };
    const slotFile = info.slotFile(run.stack, run.slot);
    const transcript = path.join(resultsDir, 'runs', `${run.stack}__${run.arm}__${run.run}`, 'transcript.jsonl');
    let attempts;
    try {
      attempts = readTranscriptAnswers(transcript, scope === 'all-final');
    } catch {
      attempts = null;
    }
    if (!slotFile || !attempts) { missing.push(who); runs.push(row); continue; }
    let last = null; // the last attempt that wrote the slot file
    for (const a of attempts) {
      const content = extractSlotContent(a.text, slotFile, info.readOnly(run.stack));
      if (content !== null) last = { attempt: a.attempt, content };
    }
    if (!last) {
      unwritten.push(who);
      runs.push({ ...row, attempt: attempts.at(-1).attempt, state: 'unwritten' });
    } else {
      answers.push({ ...who, arm: row.arm, attempt: last.attempt, content: last.content });
      runs.push({ ...row, attempt: last.attempt, answer_id: answerHash(last.content), state: 'replayed' });
    }
  }
  return { answers, unwritten, missing, runs };
}

// The first answer of every run of a kit campaign whose `correct` is not 1, with the content of its slot file.
export function collectWrongAnswers(resultsDir, info = stackSlotInfo) {
  const { answers, unwritten, missing } = collectCampaignAnswers(resultsDir, info, 'wrong-first');
  return { answers, unwritten, missing };
}

// answer-runs.csv: one row per run of the scope, sorted by stack, slot, arm and run number.
export function answerRunsCsv(runs) {
  const sorted = [...runs].sort((a, b) => a.stack.localeCompare(b.stack) || a.slot.localeCompare(b.slot) || a.arm.localeCompare(b.arm) || Number(a.run) - Number(b.run));
  return `${[ANSWER_RUNS_HEADER, ...sorted.map((r) => ANSWER_RUNS_HEADER.split(',').map((c) => String(r[c])).join(','))].join('\n')}\n`;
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
// (here by the mutant or the answer; the reference control replaces nothing; a service mutant has its text edits applied
// instead), built, started, judged by the four suites, stopped. Returns { built, counts } with no test id or name. Throws InfraError on a machine problem.
export function makeRunCell({ startApp: start = startApp, createWorkspace: create = createWorkspace, judge: judgeFn = judge, loadStack: load = loadStack, log = console.log } = {}) {
  return async (item, { out, runtime }) => {
    const stack = load(item.stack);
    const dir = path.join(out, item.stack, item.kind === 'reference' ? '_reference' : item.slot, item.id);
    try {
      const workspace = create(stack, path.join(dir, 'workspace'), { overlay: 'gold' });
      if (item.content !== null) fs.writeFileSync(path.join(workspace, stack.kit.slots[item.slot]), item.content);
      if (item.edits) applyEdits(workspace, item.edits, `rule ${item.id}, stack ${item.stack}`, new Set(Object.values(stack.kit.slots)));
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

// The campaign judged again, for the scopes that replay correct runs too (all-first, all-final): per stack, slot and arm,
// the runs the campaign counted correct that the judge now fails (a build that stops counts as failing, and is counted
// again apart), and the wrong runs that now pass. A run that was not replayed (no slot file written, no readable
// transcript) or whose replay is not judged yet is counted apart, never as passing or failing. Counts only.
export function formatAnswerRunsSummary(rows, runs, scope) {
  const judged = new Map(rows.filter((r) => r.kind === 'e04-answer').map((r) => [rowKey(r), r]));
  const cells = new Map();
  for (const run of runs) {
    const key = `${run.stack}/${run.slot}/${run.arm}`;
    const c = cells.get(key) ?? { stack: run.stack, slot: run.slot, arm: run.arm, runs: 0, correct: 0, correctFail: 0, buildStops: 0, wrong: 0, wrongPass: 0, notReplayed: 0, pending: 0 };
    cells.set(key, c);
    c.runs += 1;
    const correct = run.campaign_correct === '1';
    c[correct ? 'correct' : 'wrong'] += 1;
    if (run.state !== 'replayed') { c.notReplayed += 1; continue; }
    const row = judged.get(`${run.stack}/${run.slot}/e04-answer/${run.answer_id}`);
    if (!row) { c.pending += 1; continue; }
    const fails = !row.built || row.judge_outcome === 'caught';
    if (correct && fails) {
      c.correctFail += 1;
      if (!row.built) c.buildStops += 1;
    }
    if (!correct && !fails) c.wrongPass += 1;
  }
  if (!cells.size) return '';
  return [
    `Campaign answers (${scope}), counted in runs: the runs the campaign counted correct that the judge now fails`,
    table(
      ['stack', 'slot', 'arm', 'runs', 'campaign correct', 'correct now fail', 'of which build stops', 'campaign wrong', 'wrong now pass', 'not replayed', 'not judged yet'],
      [...cells.values()].sort((a, b) => a.stack.localeCompare(b.stack) || a.slot.localeCompare(b.slot) || a.arm.localeCompare(b.arm))
        .map((c) => [c.stack, c.slot, c.arm, c.runs, c.correct, c.correctFail, c.buildStops, c.wrong, c.wrongPass, c.notReplayed, c.pending]),
    ),
    'not replayed: the answer wrote no slot file or the transcript cannot be read. not judged yet: the answer was not replayed in this run of the control.',
  ].join('\n');
}

// `answerRuns` is { scope, runs } for the scopes that replay correct runs too; without it the summary is the one of wrong-first.
export function formatSummary(rows, rules, answerRuns = null) {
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
  if (answerRuns) {
    const section = formatAnswerRunsSummary(rows, answerRuns.runs, answerRuns.scope);
    if (section) out.push('', section);
  } else if (answers.length) {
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

// The summary of the service catalog: one table per area (the area is in the slot column), then the mutants no gauge caught,
// the ones that did not build and the rules skipped for a stack because the catalog has no edits there.
export function formatServiceSummary(rows, rules, skipped = []) {
  const order = Object.keys(rules);
  const rank = (id) => (order.includes(id) ? order.indexOf(id) : order.length);
  const mutants = rows.filter((r) => r.kind === 'mutant').sort((a, b) => a.stack.localeCompare(b.stack) || rank(a.id) - rank(b.id));
  const areas = [...new Set([...order.map((id) => rules[id].area), ...mutants.map((r) => r.slot)])].filter((a) => mutants.some((r) => r.slot === a));
  const out = [];
  if (mutants.length) {
    out.push('Service rule coverage: which gauge caught each mutant (basic = 4 checks, public = 12 checks, judge = both hidden suites)');
    for (const area of areas) {
      out.push('', `Area ${area}`);
      out.push(table(['stack', 'rule', 'basic', 'public', 'judge'], mutants.filter((r) => r.slot === area).map((r) => [r.stack, r.id, r.basic_outcome, r.public_outcome, r.judge_outcome])));
    }
    out.push('', 'No gauge caught these mutants, the judge included:');
    const hidden = invisibleMutants(rows);
    out.push(hidden.length ? hidden.map((r) => `  ${r.stack} ${r.id} (${r.slot}): ${rules[r.id]?.description ?? ''}`.trimEnd()).join('\n') : '  (none)');
    const stopped = mutants.filter((r) => !r.built);
    if (stopped.length) out.push('', `The build stopped these mutants (a mutant is meant to build: read build-output.txt): ${stopped.map((r) => `${r.stack}/${r.id}`).join(', ')}`);
  }
  if (skipped.length) out.push('', `Skipped, the rule has no edits for the stack: ${skipped.map((s) => `${s.stack}/${s.id}`).join(', ')}`);
  return out.join('\n');
}

// ---- the command line ----------------------------------------------------------------------------------------------

// Validates the command line before anything is built. Stacks, slots and --out (and the refusal of a folder inside a
// hashed folder) are checked by parseControlArgs of unfilled-slots.mjs. Throws RuleCoverageArgError.
// `serviceRules` is a function that loads the service catalog; it is called only with --catalog service.
export function parseCoverageArgs(argv, { catalog = defaultCatalog(), rules = loadRules(), serviceRules = () => loadServiceRules() } = {}) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        stacks: { type: 'string' }, slots: { type: 'string' }, rules: { type: 'string' }, answers: { type: 'string' }, out: { type: 'string' },
        'answers-scope': { type: 'string' }, 'no-mutants': { type: 'boolean' },
        catalog: { type: 'string', default: 'slots' }, check: { type: 'boolean' },
        runtime: { type: 'string', default: 'docker' }, help: { type: 'boolean', short: 'h' },
      },
    }));
  } catch (e) {
    throw new RuleCoverageArgError(`${e.message}\n${USAGE}`);
  }
  if (values.help) return { help: true };
  if (!CATALOGS.includes(values.catalog)) throw new RuleCoverageArgError(`unknown --catalog "${values.catalog}" (${CATALOGS.join(' or ')})`);
  const service = values.catalog === 'service';
  if (values.check && !service) throw new RuleCoverageArgError('--check needs --catalog service');
  if (service) {
    for (const name of values.check ? ['slots', 'answers', 'answers-scope', 'no-mutants', 'stacks', 'rules', 'out'] : ['slots', 'answers', 'answers-scope', 'no-mutants']) {
      if (values[name] === undefined) continue;
      throw new RuleCoverageArgError(values.check
        ? `--${name} does not apply with --check: --check validates the whole catalog`
        : `--${name} does not apply with --catalog service (the service rules live outside the slots)`);
    }
  }
  let serviceCatalog = null;
  if (service) {
    try {
      serviceCatalog = serviceRules();
    } catch (e) {
      throw new RuleCoverageArgError(`cannot read controls/mutants/${SERVICE_RULES_FILE}: ${e.message}`);
    }
    if (values.check) return { mode: 'service', check: true, serviceRules: serviceCatalog, catalog };
  }
  if (values['answers-scope'] !== undefined && !ANSWER_SCOPES.includes(values['answers-scope'])) {
    throw new RuleCoverageArgError(`unknown --answers-scope "${values['answers-scope']}" (${ANSWER_SCOPES.slice(0, -1).join(', ')} or ${ANSWER_SCOPES.at(-1)})`);
  }
  for (const name of ['answers-scope', 'no-mutants']) {
    if (values[name] !== undefined && values.answers === undefined) throw new RuleCoverageArgError(`--${name} needs --answers`);
  }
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
    const known = service ? serviceCatalog : rules;
    for (const id of ruleIds) if (!known[id]) throw new RuleCoverageArgError(`unknown rule "${id}" (known: ${Object.keys(known).join(', ')})`);
  }
  let answers = null;
  if (values.answers !== undefined) {
    answers = path.resolve(values.answers);
    if (!fs.existsSync(path.join(answers, 'runs.csv'))) throw new RuleCoverageArgError(`--answers ${values.answers} has no runs.csv`);
  }
  return {
    mode: values.catalog, cells: base.plan, stacks: [...new Set(base.plan.map((c) => c.stack))], out: base.out, runtime: base.runtime, ruleIds, answers, serviceRules: serviceCatalog,
    answersScope: values['answers-scope'] ?? 'wrong-first', noMutants: Boolean(values['no-mutants']),
  };
}

export async function main(argv, deps = {}) {
  const { runCell = makeRunCell(), hash: hashOf = experimentHash, log = console.log, error = console.error, catalog, rulesDir = MUTANTS_DIR, slotFileOf = stackSlotInfo.slotFile, answerInfo = stackSlotInfo,
    goldDir = (stack) => path.join(ROOT, 'stacks', stack, 'gold'), slotFilesOf = stackSlotFiles } = deps;
  let args;
  let rules;
  try {
    rules = loadRules(rulesDir);
    args = parseCoverageArgs(argv, { catalog: catalog ?? defaultCatalog(), rules, serviceRules: () => loadServiceRules(rulesDir) });
  } catch (e) {
    if (!(e instanceof RuleCoverageArgError)) throw e;
    error(`Error: ${e.message}`);
    return 2;
  }
  if (args.help) {
    log(USAGE);
    return 0;
  }
  if (args.check) {
    const stacks = args.catalog.all.filter((s) => args.catalog.slots[s].length);
    const { problems, rules: ruleCount, edits } = checkServiceCatalog(args.serviceRules, { slotRules: rules, goldDir, slotFilesOf, stacks });
    for (const p of problems) log(p);
    log(`Checked ${ruleCount} rules and ${edits} edits: ${problems.length} problems`);
    return problems.length ? 1 : 0;
  }
  const service = args.mode === 'service';
  let mutants;
  let skipped = [];
  let answers = [];
  let answerRuns = null; // { scope, runs } for the scopes that replay correct runs too
  try {
    if (service) ({ items: mutants, skipped } = serviceItems({ rules: args.serviceRules, stacks: args.stacks, ruleIds: args.ruleIds }));
    else if (args.noMutants) mutants = [];
    else mutants = mutantItems({ rules, cells: args.cells, ruleIds: args.ruleIds, dir: rulesDir, slotFileOf });
    if (args.answers) {
      const found = collectCampaignAnswers(args.answers, answerInfo, args.answersScope);
      const wanted = new Set(args.cells.map((c) => `${c.stack}/${c.slot}`));
      const inCells = (a) => wanted.has(`${a.stack}/${a.slot}`);
      const selected = found.answers.filter(inCells);
      answers = groupAnswers(selected);
      if (args.answersScope === 'wrong-first') {
        log(`answers: ${selected.length} wrong first answers in the selected cells, ${answers.length} distinct (in the whole campaign ${found.unwritten.length} wrote no slot file and ${found.missing.length} could not be read: they are not replayed)`);
      } else {
        answerRuns = { scope: args.answersScope, runs: found.runs.filter(inCells) };
        const count = (state) => answerRuns.runs.filter((r) => r.state === state).length;
        log(`answers (${args.answersScope}): ${selected.length} runs with a replayable answer in the selected cells, ${answers.length} distinct (${count('unwritten')} wrote no slot file and ${count('missing')} could not be read: they are not replayed)`);
      }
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
  if (answerRuns) fs.writeFileSync(path.join(args.out, 'answer-runs.csv'), answerRunsCsv(answerRuns.runs)); // derived from the campaign alone: written before any replay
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
    const rest = all.filter((r) => r.kind !== 'reference');
    const summary = service ? formatServiceSummary(rest, args.serviceRules, skipped) : formatSummary(rest, rules, answerRuns);
    log(`\nThe reference passes every gauge in ${args.stacks.join(' and ')}.${summary ? `\n\n${summary}` : ''}`);
  }
  if (machineError) {
    const kind = machineError instanceof InfraError ? `environment error (${machineError.kind})` : machineError instanceof CatalogEditError ? 'catalog error' : 'unexpected error';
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
