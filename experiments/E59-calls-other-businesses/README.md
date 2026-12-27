# E59: the machine of the calls, in four other businesses

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
