#!/usr/bin/env node
// Mechanical marks on what the model wrote in a kit campaign: for the first answer of every run, does the code show the
// rules of its slot? A mark is a pattern on the text of the answer. It says the rule is written down, not that it is right.
//
// From bench/:  node controls/answer-marks.mjs --results <results directory> [--csv <file>]
// Exit code: 0 done; 2 bad arguments or a missing file.
// It reads runs.csv and the transcript of each run (what the model was sent and what it answered). It never reads
// metrics.json or the hidden suites, and it changes nothing. Like the other controls it lives outside the experiment hash.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

export const CSV_HEADER = 'stack,arm,slot,run,built_final,correct,mark,value';
const USAGE = 'Usage: node controls/answer-marks.mjs --results <results directory> [--csv <file>]';

// The name the installed code imports, per slot: [TypeScript, Python].
export const SLOT_FUNCTION = {
  discount: ['computeDiscount', 'compute_discount'],
  cart: ['parseCart', 'parse_cart'],
  signature: ['verifyWebhook', 'verify_webhook'],
  webhook: ['decideWebhook', 'decide_webhook'],
  ledger: ['ledgerEntries', 'ledger_entries'],
};

// Modules a Next.js slot may import without a new dependency: relative files, the project alias, Node and the two
// packages the skeleton installs.
const KNOWN_MODULE = /^(\.{1,2}\/|@\/|node:|crypto$|pg$|next($|\/))/;

const every = {
  // The answer defines the function the installed code calls, under its name, and not as an async function.
  defines_function: (code, slot) => {
    const [ts, py] = SLOT_FUNCTION[slot];
    return new RegExp(`export function ${ts}\\b|^def ${py}\\b`, 'm').test(code);
  },
  // The answer imports a package the skeleton does not install.
  imports_other_package: (code) =>
    [...code.matchAll(/^import .*? from ['"]([^'"]+)['"]/gm)].some((m) => !KNOWN_MODULE.test(m[1])),
};

const perSlot = {
  signature: {
    // Task: `X-Signature: sha256=<hex>`.
    handles_prefix: (code) => code.includes('sha256='),
    // Task: the signed string is `<timestamp>.<raw request body>`, with the timestamp as it was received.
    signs_received_timestamp: (code) =>
      /\$\{timestamp\}\.\$\{rawBody\}|f"\{timestamp\}\.|timestamp\.encode\(\) \+ b"\."/.test(code),
    // Task: more than 300 seconds away from now is rejected.
    names_300_seconds: (code) => /\b300\b/.test(code),
  },
  webhook: {
    // Task, step 4: an order that is not pending changes nothing.
    reads_order_status: (code) => /orderStatus\s*[!=]==|order_status\s*[!=]=/.test(code),
    // Task, step 5: the amount of the event is compared with the total of the order.
    compares_amount: (code) => /eventAmountMinor\s*[!=]==|event_amount_minor\s*[!=]=/.test(code),
  },
  discount: {
    // The rounding the language gives by default: Math.round (half up) or Python's round (half to even).
    language_rounding: (code) => /Math\.round\(|(^|[^.\w])round\(/.test(code),
    // Task: round-half-to-even, named in the code.
    names_half_to_even: (code) => /half.?(to.?)?even|banker|ROUND_HALF_EVEN/i.test(code),
    // Task: never more than 3,000,000.
    applies_cap: (code) => /\b3_?000_?000\b/.test(code),
    // Task: the subtotal must be at least 10,000,000.
    names_threshold: (code) => /\b10_?000_?000\b/.test(code),
    // Task: 10% off, written as a product by 0.1, as 10 over 100, or as a division by 10.
    applies_ten_percent: (code) => /\*\s*0\.1\b|\*\s*10\s*\)?\s*\/\/?\s*100\b|\/\s*10\b|divmod\([^)]*,\s*10\s*\)/.test(code),
  },
  cart: {
    // Task: the same sku twice makes the cart invalid.
    duplicate_check: (code) => /seen|new Set\b|= set\(\)|duplicate/i.test(code),
    // Task: a qty that is not an integer makes the cart invalid.
    integer_check: (code) => /Number\.isInteger|isinstance\(\s*qty\s*,\s*int\s*\)/.test(code),
    // Task: items missing or empty makes the cart invalid.
    empty_check: (code) => /length === 0|length < 1|!items\.length|not items|len\(items\) == 0/.test(code),
  },
  ledger: {
    // Task, step 5: discounts_given is a debit.
    discount_is_debit: (code) => /discounts_given['"]\s*,\s*(['"]?side['"]?\s*:\s*)?['"]debit/.test(code),
    // Task, step 5: the discount entry is skipped when the discount is zero.
    skips_zero_discount: (code) => /discountMinor\s*(>|!==?)\s*0|discount_minor\s*(>|!=)\s*0|if discount_minor\s*:/.test(code),
  },
};

/** The marks of one answer: an object of mark name to boolean. Unknown slots get only the marks common to every slot. */
export function markAnswer(slot, code) {
  const marks = {};
  if (SLOT_FUNCTION[slot]) for (const [name, test] of Object.entries(every)) marks[name] = test(code, slot);
  for (const [name, test] of Object.entries(perSlot[slot] ?? {})) marks[name] = test(code);
  return marks;
}

function readCsv(file) {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((v, i) => [cols[i], v])));
}

/** One row per run and mark, for the first answer of each run of a results directory. */
export function collect(resultsDir) {
  const rows = [];
  for (const run of readCsv(path.join(resultsDir, 'runs.csv'))) {
    if (!run.slot) continue;
    const transcript = path.join(resultsDir, 'runs', `${run.stack}__${run.arm}__${run.run}`, 'transcript.jsonl');
    const first = JSON.parse(fs.readFileSync(transcript, 'utf8').split('\n')[0]);
    const code = first.answer?.content ?? '';
    for (const [mark, value] of Object.entries(markAnswer(run.slot, code))) {
      rows.push({
        stack: run.stack,
        arm: run.arm.split('.')[0],
        slot: run.slot,
        run: run.run,
        built_final: run.built_final === 'true' ? 1 : 0,
        correct: run.correct,
        mark,
        value: value ? 1 : 0,
      });
    }
  }
  return rows;
}

export function toCsv(rows) {
  const cols = CSV_HEADER.split(',');
  return [CSV_HEADER, ...rows.map((r) => cols.map((c) => r[c]).join(','))].join('\n') + '\n';
}

/** Counts per stack, slot and mark: answers with the mark, and how many of those belong to correct runs. */
export function summarize(rows) {
  const cells = new Map();
  for (const r of rows) {
    const key = `${r.stack},${r.slot},${r.mark}`;
    const c = cells.get(key) ?? { runs: 0, marked: 0, markedCorrect: 0, correct: 0 };
    c.runs += 1;
    if (r.correct === '1') c.correct += 1;
    if (r.value) {
      c.marked += 1;
      if (r.correct === '1') c.markedCorrect += 1;
    }
    cells.set(key, c);
  }
  return cells;
}

function main() {
  let values;
  try {
    ({ values } = parseArgs({ options: { results: { type: 'string' }, csv: { type: 'string' } } }));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    return 2;
  }
  if (!values.results || !fs.existsSync(path.join(values.results, 'runs.csv'))) {
    console.error(`runs.csv not found.\n${USAGE}`);
    return 2;
  }
  const rows = collect(values.results);
  if (values.csv) fs.writeFileSync(values.csv, toCsv(rows));
  console.log('stack,slot,mark,runs,correct_runs,answers_with_mark,of_them_correct');
  for (const [key, c] of [...summarize(rows)].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${key},${c.runs},${c.correct},${c.marked},${c.markedCorrect}`);
  }
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(main());
