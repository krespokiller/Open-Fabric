# E22: Is the gauge worth more than one page of advice?

In [E21](../E21-building-an-unseen-business/README.md) the builds with a gauge made from the rules were correct far more often than the builds without it. But the services without a gauge fail the same one or two tests every time, and in `stock` nearly all that the gauge finds in them is bad data that ends in an error 500, which has nothing to do with the rules of the business. One page of advice might be enough for that, and it costs nothing. This pilot compares the two.

**The gauge beats the page, 4 correct services of 8 against 1, but it barely beats nothing at all, which gets 3.** The page does not help. And in `timesheets` the 12 services, with a gauge or without it, fail the same test: a case that the brief leaves open. The six contracts had marked it as open, and the kit said nothing. That is worth more than the comparison, and it goes to [E06](../E06-piece-questions/README.md).

| Field | Value |
| --- | --- |
| Status | `reported` (exploratory) |
| Kind | exploratory. A confirmatory stage needs new businesses |
| Dates | Designed 2026-12-23, before any build of `timesheets` or `takeaway`. Ran 2026-12-23 |
| Data | [`data/`](data/): the runs, the harness reports without the table of tests, the ids of the failed tests, and the exam with a front (`front.csv`) |
| Theses | T32 (proposed), defined in [`docs/theses.md`](../../docs/theses.md) |
| Scope | Next.js; Claude Code with Haiku; the briefs `timesheets` and `takeaway` |
| Tag and hash | None: exploratory. The hash of each results folder is in its report |

## 1. Verdict per thesis

None: the stage is exploratory. By the criterion written before, it supports going on with the gauge: 3 more correct runs of 8 than the page, the least that was asked for, and the failures avoided are different tests. **Against `workshop` the difference is one service of 8, which says nothing.**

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
| Selftest of the harness (Next.js, fake model) | Passed right before the builds |
| Wrong checks left in each gauge, on the reference | 0. From the contracts: 137 and 124 checks for `takeaway`, 114 and 123 for `timesheets`. By hand: 324 written, 8 of them wrong; each group of three contracts drops those 8 and no other |

## 4. Results

| Brief | Arm | Correct | Failed tests, by run | Dollars per build | Minutes |
| --- | --- | --- | --- | --- | --- |
| `takeaway` (44 tests) | `workshop` | 3 of 4 | none; none; `roles`; none | 0.185 | 8 |
| | `workshop-list` | 1 of 4 | `down-503` `down-drop` `race-day`; none; `repeat`; `roles` | 0.241 | 9 |
| | `workshop-mixed` | 4 of 4 | none | 0.116 | 27 |
| `timesheets` (27 tests) | `workshop` | 0 of 4 | `when` in the four | 0.207 | 8 |
| | `workshop-list` | 0 of 4 | `when` in the four, and `repeat` in run 2 | 0.219 | 9 |
| | `workshop-mixed` | 0 of 4 | `when` in the four | 0.130, without run 2 | 30 |

- **`workshop-mixed` 4 of 8, `workshop` 3 of 8, `workshop-list` 1 of 8.** The assistant expected 3 to 6, 0 to 2 and 2 to 5, and then a tie. It was wrong about both rivals.
- **The page of advice does not help.** It names what to do with a provider that fails, with repeated requests and with other people's data, and its services fail in all three. It also costs more. With 8 builds this may be chance, but it is not the good product that the assistant had in mind.
- **Apart from `when`, the services with the gauge fail nothing.** That is 0 of 8, against 1 of 8 from the brief alone and 4 of 8 with the page.
- **The gauge is not cheaper.** The authors cost US$1.60: 0.86 and 0.30 for the contracts of `timesheets` and `takeaway`, 0.19 and 0.25 for the checks by hand. With the builds it is over US$2.45, plus one run whose cost was lost. The 8 builds of `workshop` cost US$1.57. It also takes more than three times as long, and one build used up its 45 minutes.

### The test that every service of `timesheets` fails

**It is a question that nobody asked the client.** The brief says that people type in a shift after it has ended, and not what happens with one that has not ended.

1. A separate reader, who was not told the idea, read the test and the brief. It found the test a fair reading that a careful developer would reach, though it is not stated (about 75% sure), and the fault the same in the first six services.
2. The six contracts, written one by one, all mark that case as not said. The kit leaves such cases out of the checks and tells the builder nothing.
3. **A front that refuses a shift with its end in the future repairs the 12 services in that test.** Eleven then pass their whole exam, and the other one keeps its `repeat`. A front that lets everything through changes nothing ([`data/front.csv`](data/front.csv)).

With that one answer given, the count would be 8 of 8 with the gauge, 7 of 8 from the brief alone and 4 of 8 with the page. This last count was made after seeing the results, and it is no measure of the arms.

## 5. Deviations

- **Run 2 of `workshop-mixed` in `timesheets` used up its time.** The service was judged as it was at that moment. Its cost was not recorded.
- **The machine was not left alone all the time.** During the builds of `timesheets` the questions of four groups of contracts were computed, at the lowest priority, the unit tests of the kit ran once, and 18 short runs of Haiku wrote lists of questions. The minutes of those builds may be somewhat high.
- **The assistant read the brief of `timesheets` with six builds still to run.** Nothing that the builds use changed after that.

## 6. Limits

- One model, one stack, two businesses, and two builds share each set of contracts.
- The kit was corrected with what the references of `takeaway` answered to its wrong checks, so `takeaway` is no longer unseen for the kit. Its exam is unseen for everybody.

## 7. What changes

- The page of advice is dropped as a product.
- Where the brief is clear, Haiku alone gets close to the gauge, at a lower price. The gauge has no proven place there.
- What the gauge cannot repair is what the client did not say, and the contracts saw it. [E06](../E06-piece-questions/README.md) measures if contracts find those gaps better than just asking for questions.
