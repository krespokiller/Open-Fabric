# E22: Is the gauge worth more than one page of advice?

In [E21](../E21-building-an-unseen-business/README.md) the builds with a gauge made from the rules were correct far more often than the builds without it. But the services without a gauge fail the same one or two tests every time, and in `stock` nearly all that the gauge finds in them is bad data that ends in an error 500, which has nothing to do with the rules of the business. One page of advice might be enough for that, and it costs nothing. This pilot compares the two. **It is running.**

| Field | Value |
| --- | --- |
| Status | `running` since 2026-12-23 |
| Kind | exploratory. A confirmatory stage needs new businesses |
| Dates | Designed 2026-12-23, before any build of `timesheets` or `takeaway` |
| Theses | T32 (proposed), defined in [`docs/theses.md`](../../docs/theses.md) |
| Scope | Next.js; Claude Code with Haiku; the briefs `timesheets` and `takeaway` |
| Tag and hash | None: exploratory. The hash of each results folder is in its report |

## 1. Verdict per thesis

None. The stage is exploratory.

## 2. Design

**Who decided what.** The owner asked on 2026-12-23 to go on and iterate until a way is found, and authorized runs with Haiku. The question, the arms and the numbers are the assistant's. The owner has not confirmed them.

| Item | Value |
| --- | --- |
| Arms | `workshop`: the brief and the empty project. `workshop-list`: the same and one page of what usually breaks in any service ([`arms/hazards.md`](../../bench/arms/hazards.md)). `workshop-mixed`: the same as `workshop` and the command `gauge`, with checks from three contracts and from one author who wrote them by hand, less those that the contracts contradict |
| The authors | All Haiku, each one alone, from the brief. Never chosen and never corrected. The contracts of `takeaway` were written with the guide of 2026-12-23, which has optional fields and lists of texts; those of `timesheets` with the guide before it |
| Runs | 4 per brief and arm, 24 in total, one attempt each, the arms in the same session, with nothing else running on the machine |
| Judge | `judge.mjs` of each exam in [`bench/gauge-lab/heldout/`](../../bench/gauge-lab/heldout/). Nobody who works on the kit has opened them, and no build has used them |
| Primary measure | Correct runs: every test of the exam passes |
| Other measures | Which tests fail, by a hash of their name: failures that repeat are one fact, not many. Dollars and minutes per build. Dollars of the authors |

**What would support going on with the gauge.** At least 3 more correct runs of 8 than `workshop-list`, and the failures it avoids are not all the same test.

**What would count against it.** `workshop-list` gets as many correct runs as `workshop-mixed`, or more. Then the page of advice is the better product, and the gauge has to earn its cost elsewhere.

**What the assistant expects, written before the runs.** `workshop` 0 to 2 of 8, `workshop-list` 2 to 5, `workshop-mixed` 3 to 6.

**Also before the runs:** a control of [E21](../E21-building-an-unseen-business/README.md) showed that a zero byte in a text explains most of its difference. The page names that fault, so the assistant now thinks that a tie is the most likely result.

**The page favours the rival on purpose.** It was written after seeing what the gauge finds in the services of E21, so it names those faults. If the gauge wins, it wins against a good page.

## 3. Controls

| Control | Result |
| --- | --- |
| Each exam passes its own reference and its sound variants, and fails its planted defects | Done by its author, see [E19](../E19-who-writes-the-gauge/README.md) |
| Unit tests of the harness, leak check included | 236 of 236 on 2026-12-23, with the code of the runs |
| Selftest of the harness (Next.js, fake model) | Runs right before the builds, which only start if it passes |
| Wrong checks left in each gauge, on the reference | 0. From the contracts: 137 and 124 checks for `takeaway`, 114 and 123 for `timesheets`. By hand: 324 written, 8 of them wrong; each group of three contracts drops those 8 and no other |

## 4. Results

Not run yet.

## 5. Deviations

None yet.

## 6. Limits

- One model, one stack, two businesses, and two builds share each set of contracts.
- The kit was corrected with what the references of `takeaway` answered to its wrong checks, so `takeaway` is no longer unseen for the kit. Its exam is unseen for everybody.

## 7. What changes

Waits for the results.
