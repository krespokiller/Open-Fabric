# E21: Building a business that nobody tuned for

[E20](../E20-building-with-its-own-gauge/README.md) joined the author of the rules and the builder on three briefs that the kit was tuned on: 7 of 12 correct. This experiment does it on four businesses whose exams nobody who works on the kit has opened, and with three authors of the rules in place of one. **It ran: 15 of 16 correct with the gauge and 4 of 16 without it, and most of the difference comes from one trap that has nothing to do with the rules, a zero byte in a text.**

| Field | Value |
| --- | --- |
| Status | `reported` (exploratory) |
| Kind | exploratory. A confirmatory stage needs more businesses |
| Dates | Designed 2026-12-23, before any gauge for `invoices` or `classes` was scored. Ran 2026-12-23 |
| Data | [`data/`](data/): the runs, the harness reports without the table of tests, and the ids of the failed tests |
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

**By the criterion written before, this supports going on:** 11 more correct runs of 16 with the gauge, against the 5 asked for, and not fewer in any business. **The reading below it matters more than the criterion.**

| Business | Arm | Tests passed, run by run | Correct | Dollars per build | Minutes per build |
| --- | --- | --- | --- | --- | --- |
| `invoices` (25 tests) | `workshop` | 24, 24, 24, 22 | 0 of 4 | 0.083 | 6 |
| `invoices` | `workshop-contract` | 25, 25, 25, 23 | 3 of 4 | 0.089 | 9 |
| `classes` (30 tests) | `workshop` | 28, 28, 28, 28 | 0 of 4 | 0.138 | 7 |
| `classes` | `workshop-contract` | 30, 30, 30, 30 | 4 of 4 | 0.333, without run 4 | 35 |
| `stock` (22 tests) | `workshop` | 21, 21, 21, 21 | 0 of 4 | 0.067 | 6 |
| `stock` | `workshop-contract` | 22, 22, 22, 22 | 4 of 4 | 0.065 | 16 |
| `rental` (25 tests) | `workshop` | 25, 25, 25, 25 | 4 of 4 | 0.081 | 7 |
| `rental` | `workshop-contract` | 25, 25, 25, 25 | 4 of 4 | 0.080 | 17 |

- **15 of 16 correct with the gauge, 4 of 16 without it.** The assistant expected 5 to 9 with it and 0 to 2 without it.
- **In `rental` the gauge adds nothing but time.** All eight services are correct.
- **The 12 failures without the gauge are not 12 independent facts.** In each business the four services fail the same tests: one in `stock`, one in `invoices` and two in `classes`. `invoices` run 4 fails two more, and those two are also the ones that the run 4 with the gauge fails. So the result rests on three businesses with one or two traps each, which Haiku falls into every time. An exact test over the runs would claim more than the data can hold. This was looked at with the names of the tests hidden, by a hash.
- **In `stock` the gauge finds no broken rule of the business in the services built without it.** The same frozen gauges ran later over those four services, with 137 and 139 checks. In all four, a name with a zero byte ends in an error 500. Three of the four also answer 500 to other bad data, such as a number too big for its column or a day that does not exist, or accept it. In two of them one story ends in an error 500 as well. No check says that a rule was read or written wrong. So in `stock` the likely value of the gauge is that it tries bad data, which needs no contract: one page of advice might do the same. [E22](../E22-gauge-or-list/README.md) compares them.
- **In `invoices` it is the same trap.** With 106 and 103 checks, what the four services built without the gauge share is one failed check: a client whose name has a zero byte ends in an error 500, and a client without its days to pay is accepted. Run 4 also lets several payments or credit notes sent at the same moment go over what is owed. No check says that a rule of the business was written wrong.
- **In `classes` it is there again.** In all four services built without the gauge, a zero byte in the name of a person or in the title of a class ends in an error 500. Three accept a class on 30 February. Run 1 also breaks with a provider call that makes no sense, and run 4 with days that do not exist and with calls at the same moment.
- **Proven by a control: a filter of one line gives most of the difference.** The exam ran again over the 12 services built without the gauge, with a small front that answers 400 to any body with a zero byte and lets the rest through ([`data/front.csv`](data/front.csv)). All four services of `stock` then pass their whole exam, and three of the four of `invoices`. Run 4 of `invoices` still fails its two tests of calls at the same moment. In `classes` the front removes one of the two failures of each service, and the other one goes in three of the four only when the front also refuses days that do not exist. There a test that passed before (C19) fails with the filter and not with a front that lets everything through, so no service of `classes` passes whole and its case is less clean.
- **`rental` confirms it from the other side.** Its four services built without the gauge have the same fault, and their exam does not look for it, so they pass.
- **What this result shows and what it does not.** A gauge that tries hostile data on every field makes the services correct where Haiku alone never does. It does not show that contracts of the rules are worth their cost: no rule of a business was found wrong in a service that Haiku built from scratch. With the contracts, the builds with the gauge cost US$3.45 and the unknown cost of one run, against US$1.48: more than twice as much, over the limit that T32 sets.
- **The times of `stock` and `rental` include other work.** Measurements of the kit ran on the same machine during those builds, so their minutes are an upper bound.
- **The contracts are apart.** The six contracts cost US$0.35 for `invoices`, 0.50 for `classes`, 0.41 for `stock` and 0.25 for `rental`: US$1.51 for the 16 builds with the gauge.
- **The gauge of `classes` is a bad one.** On the reference, 28 and 37 of its checks were wrong ([E19](../E19-who-writes-the-gauge/README.md)), and still its four builds passed the exam. The command tells the agent to go to the brief when a check fails, and to correct whichever of the two is wrong. It cost time: 21, 34, 42 and 45 minutes, against 6 to 8 without the gauge.
- **Run 4 of `classes` with the gauge was stopped by the limit of 45 minutes.** Its service passed the exam as it was. The harness kept no cost for it, so the average leaves it out. By the number of its messages it is between runs 1 and 2, which cost US$0.20 and US$0.34.

## 5. Deviations

**2026-12-23, while the campaign runs.** The authors of the contracts got a kit that lacked one file, so `contract check` did not start for them. 20 of the 24 wrote a stand-in for the file and ran the tool; 4 never ran it, among them `rental` 1, which is used here. The details are in [E19](../E19-who-writes-the-gauge/README.md), section 5. The builders of this experiment get the whole kit. The contracts are used as they are, and the campaign goes on as designed with the frozen kit, although the kit has been corrected since then in a work copy.

## 6. Limits

- One model, one stack, four businesses. The exams of one business share one author.
- The assistant has read the answers of the reference of `stock` and `rental` to the wrong checks of the first gauges, and parts of one contract for `invoices`. It has opened no judge and no planted defect.
- The kit was corrected with what `stock` and `rental` showed, so those two are not as unseen as `invoices` and `classes`. The results are given by brief.

## 7. What changes

- [E22](../E22-gauge-or-list/README.md) asks if one page of advice does the same for nothing.
- An exam where every service fails the same test measures one fact, not many. From now on the failed ids are looked at before a count of correct runs is given.
- The value of the rules has to be tested where the agent gets the rules wrong. These four briefs are not that place for Haiku.
