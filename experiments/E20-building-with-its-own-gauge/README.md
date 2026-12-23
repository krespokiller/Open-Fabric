# E20: Building with a gauge that an agent wrote

[E18](../E18-cost-and-serious-defects/README.md) said that a gauge takes an agent from 13 to 62 correct services of 66, with gauges made by hand by an author with a larger model. [E19](../E19-who-writes-the-gauge/README.md) asks if Haiku can write the rules of the gauge from the brief. This experiment joins them: one Haiku writes the rules before the service exists, a program makes the checks, and another Haiku builds with them. **It has not run yet.**

| Field | Value |
| --- | --- |
| Status | `designed` |
| Kind | exploratory (pilot). The confirmatory part comes after it, with briefs that no gauge was tuned on |
| Dates | Designed 2026-12-23 |
| Theses | T32 (proposed), defined in [`docs/theses.md`](../../docs/theses.md) |
| Scope | Next.js; Claude Code with Haiku; the three briefs of E18 |
| Tag and hash | None: exploratory. The hash of each results folder is in its report |

## 1. Verdict per thesis

None. The pilot gives no verdict.

## 2. Design

**Who decided what.** The owner asked on 2026-12-23 to go on and iterate, and authorized runs with Haiku. The question, the arm and the numbers are the assistant's. The owner has not confirmed them.

| Item | Pilot |
| --- | --- |
| Arm | `workshop-contract`: the brief, the empty project, and the command `gauge`, as in `workshop-gauge`. The checks come from a contract. One more sentence in the prompt: the rules were written by somebody else and can hold a mistake, and when a failure contradicts the task, the task is right |
| The contract | One for each run, never used twice and never chosen: Haiku writes it from the brief with the guide of E19, and a panel of five Haikus answers its questions. The file goes in as it came out |
| Runs | 4 per brief, 12 in total, one attempt each |
| Compared with | The arms `workshop` and `workshop-gauge` of E18: same briefs, model, tool version and judge, run the day before. It is a comparison with old runs, so it only guides |
| Judge | The hidden suites of E18 |
| Measures | Correct runs, tests failed per run, serious defects, dollars of the build, dollars of the contract and its panel, and what the agent did when its gauge was wrong |

**Biases, declared.** The guide and the kit were tuned on these three briefs (set A of E19). The pilot says if the chain works from end to end, not how well it works on a new business. That needs the briefs `stock` and `rental`, whose exams nobody who works on the kit has seen.

**What the assistant expects, written before the runs.** More correct runs than `workshop` and fewer than `workshop-gauge`: 5 to 9 of 12. Runs whose contract misreads the brief fail tests of the judge that a service from scratch passes.

**What would stop this line.** No more correct runs than from scratch, or services that are worse because the agent obeyed a wrong check.

## 3. Controls

| Control | Result |
| --- | --- |
| Unit tests of the harness | 216 of 216, with one that runs the gauge of a contract away from the repository |
| Selftest of the harness (Next.js, fake model) | Passed on 2026-12-23. It covers the loop, not the new arm |

## 4. Results

Not run yet.

## 5. Deviations

None.

## 6. Limits

- One model, one stack, few runs.
- The builder and the author of the rules are the same model. They can misread the same sentence, and then the gauge confirms the mistake.

## 7. What changes

Waits for the results.
