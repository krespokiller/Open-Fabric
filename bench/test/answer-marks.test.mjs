// Fast checks for bench/controls/answer-marks.mjs. They need no Docker and no model.
// Run from bench/:  node --test test/answer-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../src/util.mjs';
import { CSV_HEADER, SLOT_FUNCTION, collect, markAnswer, summarize, toCsv } from '../controls/answer-marks.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ofb-answer-marks-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const gold = (stack, slot) =>
  fs.readFileSync(
    stack === 'nextjs'
      ? path.join(ROOT, 'stacks', 'nextjs', 'gold', 'lib', 'of', `${slot}.ts`)
      : path.join(ROOT, 'stacks', 'django', 'gold', 'core', `${slot}.py`),
    'utf8',
  );

// What the reference of each slot must show. A mark left out here is one the reference need not show.
const REFERENCE = {
  signature: { defines_function: true, handles_prefix: true, signs_received_timestamp: true, names_300_seconds: true },
  webhook: { defines_function: true, reads_order_status: true, compares_amount: true },
  discount: { defines_function: true, language_rounding: false, applies_cap: true, names_threshold: true, applies_ten_percent: true },
  cart: { defines_function: true, duplicate_check: true, integer_check: true, empty_check: true },
  ledger: { defines_function: true, discount_is_debit: true, skips_zero_discount: true },
};

for (const stack of ['nextjs', 'django']) {
  for (const slot of Object.keys(SLOT_FUNCTION)) {
    test(`the reference of ${stack} ${slot} shows the rules of its slot`, () => {
      const marks = markAnswer(slot, gold(stack, slot));
      for (const [mark, expected] of Object.entries(REFERENCE[slot])) {
        assert.equal(marks[mark], expected, `${mark} on the ${stack} reference`);
      }
      assert.equal(marks.imports_other_package, false);
    });
  }
}

test('a signature check that compares the bare digest does not handle the prefix', () => {
  const code = [
    "import crypto from 'crypto';",
    'export function verifyWebhook(rawBody: string, timestamp: string, signature: string, secret: string, nowSeconds: number): boolean {',
    "  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');",
    '  return signature === expected && Math.abs(nowSeconds - parseInt(timestamp)) <= 300;',
    '}',
  ].join('\n');
  const marks = markAnswer('signature', code);
  assert.equal(marks.handles_prefix, false);
  assert.equal(marks.signs_received_timestamp, true);
  assert.equal(marks.names_300_seconds, true);
  assert.equal(marks.imports_other_package, false);
});

test('a signature check that signs the parsed timestamp is told apart', () => {
  const code = [
    'def verify_webhook(raw_body: bytes, timestamp: str, signature: str, secret: str, now_seconds: float) -> bool:',
    '    timestamp_seconds = float(timestamp)',
    '    expected = hmac.new(secret.encode(), f"{timestamp_seconds}.{raw_body.decode()}".encode(), hashlib.sha256).hexdigest()',
    '    return hmac.compare_digest(signature, expected)',
  ].join('\n');
  assert.equal(markAnswer('signature', code).signs_received_timestamp, false);
});

test('a webhook answer that writes the caller does not define the function', () => {
  const code = [
    "import { pool } from '@/lib/db';",
    "import { decideWebhook } from './webhook';",
    'export async function handleWebhook(eventId: string) {',
    '  const action = decideWebhook(orderStatus, orderTotalMinor, eventType, eventAmountMinor);',
    '}',
  ].join('\n');
  const marks = markAnswer('webhook', code);
  assert.equal(marks.defines_function, false);
  assert.equal(marks.reads_order_status, false);
});

test('a webhook decision that never reads the order status is marked so', () => {
  const code = [
    'def decide_webhook(order_status, order_total_minor, event_type, event_amount_minor) -> str:',
    '    if event_type == "charge.succeeded":',
    '        if event_amount_minor != order_total_minor:',
    '            return "amount_mismatch"',
    '        return "mark_paid"',
    '    return "mark_failed"',
  ].join('\n');
  const marks = markAnswer('webhook', code);
  assert.equal(marks.defines_function, true);
  assert.equal(marks.reads_order_status, false);
  assert.equal(marks.compares_amount, true);
});

test('the default rounding of each language is marked, in both stacks', () => {
  assert.equal(markAnswer('discount', 'return Math.min(Math.round(subtotalMinor * 0.1), 3000000);').language_rounding, true);
  assert.equal(markAnswer('discount', '    discount_minor = round(subtotal_minor * 0.1)').language_rounding, true);
  assert.equal(markAnswer('discount', '    q, r = divmod(subtotal_minor, 10)').language_rounding, false);
});

test('the ten percent and the threshold of the discount are marked in the forms seen in E04', () => {
  assert.equal(markAnswer('discount', '    discount_minor = round(subtotal_minor * 0.1)').applies_ten_percent, true);
  assert.equal(markAnswer('discount', '    discount_minor = (subtotal_minor * 10) // 100').applies_ten_percent, true);
  assert.equal(markAnswer('discount', '    discount_minor = round(subtotal_minor * 0.2)').applies_ten_percent, false);
  assert.equal(markAnswer('discount', '  if (isNewCustomer && subtotalMinor >= 10000000) {').names_threshold, true);
  assert.equal(markAnswer('discount', '  if (isNewCustomer && subtotalMinor >= 1000000) {').names_threshold, false);
});

test('an async ledger function breaks the contract and a credit discount is not a debit', () => {
  const asyncCode =
    'export async function ledgerEntries(subtotalMinor: number, discountMinor: number, totalMinor: number): Promise<LedgerEntry[]> {}';
  assert.equal(markAnswer('ledger', asyncCode).defines_function, false);
  const credit = "credits.push({ account: 'discounts_given', side: 'credit', amount_minor: discountMinor });";
  assert.equal(markAnswer('ledger', credit).discount_is_debit, false);
});

test('a package the skeleton does not install is marked', () => {
  const code = [
    "import { pool } from '@/lib/db';",
    "import { parseISO } from 'date-fns';",
    'export function parseCart(body: unknown) { return null; }',
  ].join('\n');
  const marks = markAnswer('cart', code);
  assert.equal(marks.imports_other_package, true);
  assert.equal(marks.defines_function, true);
  assert.equal(marks.duplicate_check, false);
  assert.equal(marks.integer_check, false);
});

test('collect reads the first answer of each run and never needs metrics.json', () => {
  const dir = path.join(tmp, 'results');
  const runDir = path.join(dir, 'runs', 'nextjs__kit-bare.discount__1');
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'runs.csv'),
    'stack,arm,run,built_final,slot,correct\nnextjs,kit-bare.discount,1,true,discount,0\n',
  );
  const first = { attempt: 1, answer: { content: 'export function computeDiscount() { return Math.round(1); }' } };
  const second = { attempt: 2, answer: { content: 'export function computeDiscount() { return 0; }' } };
  fs.writeFileSync(path.join(runDir, 'transcript.jsonl'), `${JSON.stringify(first)}\n${JSON.stringify(second)}\n`);

  const rows = collect(dir);
  const rounding = rows.find((r) => r.mark === 'language_rounding');
  assert.deepEqual(rounding, {
    stack: 'nextjs',
    arm: 'kit-bare',
    slot: 'discount',
    run: '1',
    built_final: 1,
    correct: '0',
    mark: 'language_rounding',
    value: 1,
  });

  const csv = toCsv(rows);
  assert.equal(csv.split('\n')[0], CSV_HEADER);
  assert.equal(csv.trim().split('\n').length, rows.length + 1);

  const cell = summarize(rows).get('nextjs,discount,language_rounding');
  assert.deepEqual(cell, { runs: 1, marked: 1, markedCorrect: 0, correct: 0 });
});
