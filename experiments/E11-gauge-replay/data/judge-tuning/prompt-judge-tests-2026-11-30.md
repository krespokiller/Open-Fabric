# Prompt given to the author of the new judge tests (2026-11-30)

Kept word for word. The author is an AI agent that may read the hidden suites. The assistant that wrote this prompt has not read them.

---

You add two black-box tests to `bench/suites/hidden.mjs`. They close two holes of the judge found in E11 stage 1.

## Secrecy, read first

The hidden suites are the judge. Their test names, descriptions, values and code must never reach the assistant that reads your report. Your final report holds counts and test IDs only. Do not quote or paraphrase any line of `hidden.mjs` or `hidden2.mjs`, in the report or in the Key Learnings block.

## Read

- `CLAUDE.md` (repository root).
- `bench/task/task.md`, the webhook section. The tests come from this text.
- `bench/suites/lib.mjs` and `bench/suites/hidden.mjs`, whole. Follow the conventions of `hidden.mjs`: IDs, helpers, how a test is registered.
- `bench/suites/hidden2.mjs` if you need to see how a similar case is sent.

Do not open `bench/controls/mutants/`. The tests must come from the task text, not from a mutant.

## The two behaviours

1. **A failed charge is not compared by amount.** Task, webhook processing steps 5 and 6: the amount check belongs to `charge.succeeded` only. Test: an order that is `pending`; a correctly signed `charge.failed` event whose `amount_minor` differs from the order's `total_minor`. Expect `200`, and afterwards the order is `failed`.
2. **A timestamp that is not a number is rejected.** Task, the `X-Timestamp: <unix seconds>` header and processing step 1. Test: an otherwise valid event for a `pending` order, with an `X-Timestamp` made only of letters, and an `X-Signature` computed correctly, with the real secret, over `<that timestamp>.<raw body>`. Expect `401` `INVALID_SIGNATURE`, and afterwards the order is still `pending`. The timestamp value has letters only: no digit, sign, decimal point, exponent or whitespace.

## Constraints

- Edit `bench/suites/hidden.mjs` only. Add the two tests and nothing else. Change no existing test.
- If a helper of `lib.mjs` cannot send a custom timestamp with a valid signature, sign inside the test with `node:crypto`. If that is impossible without changing `lib.mjs`, stop and report.
- The four references (Next.js, Django, Spring Boot, Laravel) must pass both tests. Assert only what the task states.
- Deterministic: no dependence on timing or on the order of the tests.
- Write no literal amount. Derive the differing amount from the order's total at run time. A unit test fails if an amount asserted by a hidden suite appears under `bench/arms/`.
- Do not run Docker. Do not commit. Do not run repository-wide formatters or installs.

## Check

From `bench/`: `node --check suites/hidden.mjs` and `node --test "test/*.test.mjs"`.

## Report

- Number of tests in `hidden.mjs` before and after.
- The IDs of the two new tests.
- Lines added and removed.
- Whether any other file changed.
- The result of the two checks, as counts.
- Any doubt about how the task reads, described without quoting the suites.
