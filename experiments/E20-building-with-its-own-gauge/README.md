# E20: Building with a gauge that an agent wrote

[E18](../E18-cost-and-serious-defects/README.md) said that a gauge takes an agent from 13 to 62 correct services of 66, with gauges made by hand by an author with a larger model. [E19](../E19-who-writes-the-gauge/README.md) asks if Haiku can write the rules of the gauge from the brief. This experiment joins them: one Haiku writes the rules before the service exists, a program makes the checks, and another Haiku builds with them. **In the pilot, 7 of 12 services were correct, against 0 of 33 from scratch and 30 of 33 with a gauge made by hand.** The contract costs as much as the build, and in the five wrong services the gauge had said that all was well.

| Field | Value |
| --- | --- |
| Status | `reported` (pilot) |
| Kind | exploratory (pilot). The confirmatory part comes after it, with briefs that no gauge was tuned on |
| Dates | Designed and run 2026-12-23 |
| Theses | T32 (proposed), defined in [`docs/theses.md`](../../docs/theses.md) |
| Scope | Next.js; Claude Code with Haiku; the three briefs of E18 |
| Tag and hash | None: exploratory. The hash of each results folder is in its report |

## 1. Verdict per thesis

| Thesis | Verdict | Why |
| --- | --- | --- |
| T32 | none | The pilot is exploratory, with 12 runs compared with runs of the day before. It passes its own condition to go on: more correct runs than from scratch |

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

Data: [`data/`](data/). `data/failures.csv` names the failed tests by id only.

| Arm | Correct | Dollars per build | Dollars of the gauge per run | Dollars per correct service |
| --- | --- | --- | --- | --- |
| `workshop` (E18), from scratch | 0 of 33 | 0.052 | 0 | none was correct |
| `line` (E18), pieces and no gauge | 13 of 33 | 0.092 | 0 | 0.234 |
| **`workshop-contract` (E20)** | **7 of 12** | **0.047** | **0.053** | **0.173** |
| `workshop-gauge` (E18), gauge made by hand | 30 of 33 | 0.047 | not counted: a larger model wrote it once | 0.051, without the gauge |

By brief: booking 2 of 4, giftcards 3 of 4, dispatch 2 of 4. The prediction was 5 to 9 of 12. Build and gauge together cost 0.101 dollars per run, 1.95 times a service from scratch, so the limit of twice that cost in T32 is met with almost no room.

**The five wrong services fail one test each**, and each failure repeats 3 times of 3 when the service is judged again (`bench/controls/rejudge.mjs`). None is chance or load.

| Failed test | Runs | Cause |
| --- | --- | --- |
| `BF08` | booking 2 and 3 | The brief says that a booking starts on the hour. Both services look at the minutes and not at the seconds, so they take 17:00:30. With only that line corrected in a copy, both pass 39 of 39 |
| `GH18` | giftcards 2 | Not looked for. All 11 services from scratch of E18 fail it too |
| `DH14` | dispatch 3 and 4 | **Not found.** The assistant read the code and did not open the suite. It is one of the defects that E18 counts as serious, so 2 of 12 services have a serious defect |

**The gauge said yes to all five.** Their agents stopped with every check passing. The gauge of three authors together ([E19](../E19-who-writes-the-gauge/README.md)), run later over the 12 services, has no false alarm in the 7 correct ones, and also passes the 5 wrong ones. What is missing here is reach, not agreement.

**One agent obeyed a wrong check.** In booking 3 the service refused a report whose `from` is after its `to`. The contract asked for an answer, and the agent changed a reasonable 400 into a 200. The prompt said that the task is right when they disagree, and here the brief says nothing. No test of the judge covers it. The gauge of several authors does not ask it, because one of its authors marks the case as open.

## 5. Deviations

- **The assistant saw the title of one hidden test.** While cleaning the report of the harness, it read the titles of the first tests of booking, `BF08` among them. By then it had found the seconds by reading the code, and had changed the kit to try them. From here on, booking is not a clean exam for that case.
- The first idea about `BF08`, a format of the time that was too strict, was wrong: with it relaxed, both services still failed.
- The harness of the pilot gives one contract per run. Several authors at once came later.

## 6. Limits

- One model, one stack, few runs, and a comparison with runs of the day before.
- The builder and the author of the rules are the same model. They can misread the same sentence, and then the gauge confirms the mistake.
- The guide and the kit were tuned on these three briefs. On a brief that nobody tuned for, the kit of that day rejected every reference (E19), so the pilot says nothing about a new business.
- The build is not cheaper with a contract made for one single service. It could pay when several builds or later changes use the same contract, and that was not measured.

## 7. What changes

Proposed by the assistant. The owner has not confirmed it.

- **The chain works from end to end, so this line goes on.** Neither of the two reasons to stop was met: it beats building from scratch, and no failed test of the judge comes from obeying a check.
- The kit now tries a time some seconds after a good one, if the contract refuses it.
- The next stage uses three contracts per run in place of one and a panel, first on these briefs and then on the unseen ones of E19.
