# E21: Building a business that nobody tuned for

[E20](../E20-building-with-its-own-gauge/README.md) joined the author of the rules and the builder on three briefs that the kit was tuned on: 7 of 12 correct. This experiment does it on four businesses whose exams nobody who works on the kit has opened, and with three authors of the rules in place of one. **It has not run yet.**

| Field | Value |
| --- | --- |
| Status | `designed` |
| Kind | exploratory. A confirmatory stage needs more businesses |
| Dates | Designed 2026-12-23, before any gauge for `invoices` or `classes` was scored |
| Theses | T32 (proposed), defined in [`docs/theses.md`](../../docs/theses.md) |
| Scope | Next.js; Claude Code with Haiku; the briefs `stock`, `rental`, `invoices` and `classes` |
| Tag and hash | None: exploratory. The hash of each results folder is in its report |

## 1. Verdict per thesis

None. The stage is exploratory.

## 2. Design

**Who decided what.** The owner asked on 2026-12-23 to go on and iterate until a way is found, and authorized runs with Haiku. The question, the arms and the numbers are the assistant's. The owner has not confirmed them.

| Item | Value |
| --- | --- |
| Arms | `workshop`: the brief and the empty project. `workshop-contract`: the same and the command `gauge`, whose checks come from three contracts together |
| The contracts | For each brief, six written by Haiku, each one alone, from the brief and the frozen guide. Runs 1 and 2 build with contracts 1, 2, 3, and runs 3 and 4 with 4, 5, 6. Never chosen and never corrected. A contract that does not load is left out by the kit, and it is said |
| Runs | 4 per brief and arm, 32 in total, one attempt each, both arms in the same session |
| Judge | `judge.mjs` of each exam in [`bench/gauge-lab/heldout/`](../../bench/gauge-lab/heldout/): 22, 25, 25 and 30 tests. An agent that did not know the kit wrote each one from the brief, and each passes its own reference |
| Primary measure | Correct runs: every test of the exam passes |
| Other measures | Tests failed per run, dollars of the build, dollars of the contracts, and the same gauge run later over the services of `workshop`: does it accept the correct ones and reject the wrong ones? |

**What would support going on.** At least 5 more correct runs of 16 with the gauge than without it, and not fewer in any brief.

**What would count against it.** No more correct runs than from scratch, or services that fail the exam because they obeyed a wrong check.

**What the assistant expects, written before the runs.** `workshop` 0 to 2 of 16. `workshop-contract` 5 to 9 of 16. Two builds share a gauge, so the 16 runs are not 16 independent gauges.

## 3. Controls

| Control | Result |
| --- | --- |
| Each exam passes its own reference and its sound variants, and fails its planted defects | Done by its author, see [E19](../E19-who-writes-the-gauge/README.md) |
| Unit tests of the harness | 224 of 224, with one for the four exams as tasks |
| Selftest of the harness (Next.js, fake model) | Passed on 2026-12-23. It covers the loop, not the four tasks |

## 4. Results

Not run yet.

## 5. Deviations

**2026-12-23, while the campaign runs.** The authors of the contracts got a kit that lacked one file, so `contract check` did not start for them. 20 of the 24 wrote a stand-in for the file and ran the tool; 4 never ran it, among them `rental` 1, which is used here. The details are in [E19](../E19-who-writes-the-gauge/README.md), section 5. The builders of this experiment get the whole kit. The contracts are used as they are, and the campaign goes on as designed with the frozen kit, although the kit has been corrected since then in a work copy.

## 6. Limits

- One model, one stack, four businesses. The exams of one business share one author.
- The assistant has read the answers of the reference of `stock` and `rental` to the wrong checks of the first gauges, and parts of one contract for `invoices`. It has opened no judge and no planted defect.
- The kit was corrected with what `stock` and `rental` showed, so those two are not as unseen as `invoices` and `classes`. The results are given by brief.

## 7. What changes

Waits for the results.
