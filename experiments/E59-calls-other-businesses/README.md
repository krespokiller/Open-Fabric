# E59: the machine of the calls, in four other businesses

**By its rule, not taken: of the four servers that had lost 8 tests or more, it gives back one whole, one nearly, and two not at all. One of those two was not damage: its client asked for a new step, and the exam does not take it. With an exam that takes it, that server goes from 5% to 87%.** The eight end at 72.3%, or 82.9% with that help, from 68.8% before the correction.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, four businesses, the servers of [E39](../E39-show-it-to-the-client/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In one business, correcting an application by what its client said broke the calls that other programs were making, and a machine that finds them gave them back ([E55](../E55-calls-that-hold/README.md), [E57](../E57-calls-that-hold-again/README.md)). E39 is showing the same damage in others. Does the same machine repair it there, without taking away what the client had won?

## 2. What was known when this was written

13 of the 16 repairs of E39 had been examined. In the arm `client`, rules and hazards together:

| Server | Before | Corrected | Tests lost | Tests won |
| --- | --- | --- | --- | --- |
| salon-1 | 56% | 55% | 10 | 9 |
| salon-2 | 62% | 83% | 8 | 28 |
| payouts-1 | 76% | 85% | 0 | 8 |
| payouts-2 | 76% | 98% | 0 | 18 |
| lending-1 | 80% | 86% | 4 | 9 |
| lending-2 | 77% | 5% | 61 | 0 |
| marketplace-1 | 67% | 17% | 46 | 4 |
| marketplace-2 | 57% | not yet | | |

The assistant had not read which tests they are, nor what the clients answered.

## 3. Design

The arm `client` of E39, its eight servers. The arm `alone` stays out: it is not the line.

1. **The calls.** From each server as it was before the correction, a session writes `calls.mjs` ([request](../../bench/line/requests/calls.md)), without seeing the correction.
2. **The machine** ([`keep.mjs`](../../bench/line/keep.mjs)) runs them before and after the correction.
3. **The repair**, only where it finds a broken call ([request](../../bench/line/requests/keep.md)). `SAID.md` is what the client answered to the list.
4. The same exams as E39.

The sessions of this experiment sum up early (`--window 100000`), which [E42](../E42-sum-up-early/README.md) took. Where the machine finds nothing, the server stays as it is and keeps its marks.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The calls are written knowing what broke | Who writes them has the server from before, and nothing else |
| The repair undoes the correction to give back the calls | What the client had won is counted apart |
| The machine cries wolf | It is counted in the servers that lost nothing |
| A second examination gives another number | The exam is a program. No model takes part in it |

## 5. Rule, fixed now

**The station goes in** if the three are met:

1. In each server that had lost 8 tests or more, at most 2 are still lost. One server may fail this.
2. Over the servers that it repairs, at least 90% of the tests won by the correction stay won.
3. All of it costs 3 dollars at most.

**Show, correct and keep the calls, together,** is taken as a stretch of the line if, over the eight, the mean after the station is at least 8 points above the servers from before the correction, which is what E39 asked of the correction alone.

The first line is the one proposed at the end of E57, with the exception added. If the rule fails, what is left lost is sorted into what `calls.mjs` did not call and what the repair did not give back.

**What the assistant expects:** marketplace-1 and lending-2 come back whole, because losing nearly everything has one cause. The two salons do not: 8 and 10 tests are more likely changes of behaviour than refused calls, and the machine only sees refusals. So the first line fails. The stretch together gives about 15 points.

## 6. Limits known before

- The client is simulated, and asks for what a real one may not.
- Whether the client asked for the new requirement in their own words decides what the repair may give back, and nobody reads that apart here.

## 7. Results (2026-12-27)

Rules and hazards together: [`data/marks.csv`](data/marks.csv). The calls and the repairs cost 0.80 dollars, plus one session without a figure because its time ran out.

| Server | Before | Corrected | After the station | Lost before the station | Lost after it | Calls refused before, and after |
| --- | --- | --- | --- | --- | --- | --- |
| salon-1 | 56% | 55% | 67% | 10 | 0 | 4, 2 |
| salon-2 | 62% | 83% | 83%, not repaired | 8 | 8 | the machine did not finish |
| payouts-1 | 76% | 85% | 85% | 0 | 0 | 1, 1 |
| payouts-2 | 76% | 98% | 98% | 0 | 0 | 4, 2 |
| lending-1 | 80% | 86% | 86% | 4 | 4 | 3, 3 |
| lending-2 | 77% | 5% | 5% | 61 | 61 | 4, 4 |
| marketplace-1 | 67% | 17% | 72% | 46 | 9 | 3, 3 |
| marketplace-2 | 57% | 82% | 82% | 0 | 0 | 15, 15 |
| **Mean** | **68.8%** | **63.8%** | **72.3%** | | | |

The rule:

| Asked for | Result | Met |
| --- | --- | --- |
| At most 2 lost in each that had lost 8 or more, with one exception | 0, 9, 8 and 61 | no |
| At least 90% of what was won stays | 68 of 69 | yes |
| 3 dollars at most | 0.80 and one session unmeasured, capped at 0.50 | yes |
| The stretch together: 8 points above the start | 3.5 | no |

The assistant expected marketplace-1 and lending-2 whole and the salons not. Of the four, only salon-2 went as expected.

**What is behind lending-2.** A reader (a session of another model) compared the words of the client with their private file. The client had asked, in their own words, for a step that has to be done first, and the repair respected it, as its request says. The exam was written before and calls the server without that step. A helper made a copy of the exam that does the step first and changes no expectation:

| | Rules, of 56 | Hazards, of 28 |
| --- | --- | --- |
| Before the correction | 42 | 23 |
| Before the correction, with the helped exam (control) | 42 | 23 |
| Now | 2 | 2 |
| **Now, with the helped exam** | **46** | **27** |

marketplace-1 goes from 72% to 75% with the same kind of help. With both, the mean of the eight is 82.9%, 14.1 points above the start. **It is a reading made after seeing the results, and the rule was about the exam as it is.** It is given because the 5% would otherwise be read as a broken server.

**What it lost and why.** Of the 13 tests that lending-1 and marketplace-1 passed before and do not now, 9 changed as the client asked, 2 are refused by something that the client asked for, 1 is an invention of the one who corrected and 1 changed without anybody asking (the reading of the helper).

**What went wrong with the instrument.**

- The request told the sessions a port other than the usual one, and two of them wrote it in their project, which then did not start in the exam. The port was put back in the copy that is examined, and they were examined again. The first attempts are not counted.
- Four sessions left `calls.mjs` outside the project. It was moved, without changing it.
- **salon-2: its calls wait for appointments to take place in real time.** The session that wrote them ran out of its 40 minutes, and the machine out of 60. A business that lives by the clock cannot be tried like this: its software needs a clock that a trial can move forward. No piece of the line has it.

**What stays.** Where the damage was an accident, the station undid it (marketplace-1, salon-1) and took away nothing that had been won. It cannot tell an accident from a wish by the size of the damage, and it does not pretend to: it left what the client had asked for.
