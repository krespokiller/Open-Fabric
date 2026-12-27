# E57: the machine of the calls, in two more applications

**By its rule, no: it is met in one of the two. The rule asked the machine for something that it does not do. Counted directly, two corrections had broken 30 of the 37 tests that passed before them, and the machine gave back the 30 in both.** That count was made after seeing the results, so it decides nothing here: it is the rule of the next try.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, two applications of the same business |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In [E55](../E55-calls-that-hold/README.md) the machine that finds the calls broken by a correction took an application from 8 to 61 rules, and its rule asked for 62. Is it so in others?

## 2. Design

The same station, with the same requests and the same `calls.mjs`, which was written from `idea`, on the other two corrections of `idea`: `idea-shown` ([E53](../E53-from-the-idea/README.md)) and `idea-marks` ([E56](../E56-mark-what-is-wrong/README.md)), the second when it is finished.

## 3. Rule, fixed now

The one of E55, word for word, and it has to be met **in both**:

- without help, the application passes at least as many rules as it passed with help before this station, less 3;
- with help, it loses 3 rules at most and no danger;
- it costs 1 dollar at most.

If `idea-marks` had broken no call, that is, if without help it is already within 3 of what it gives with help, it does not count, and `plain-shown` of E52 takes its place, with calls written from `plain`.

**What the assistant expects:** that `idea-shown` ends without help between 95 and 101, and that one of the two misses by little. The help also covers steps that `idea` lacked before being corrected, and this station does not add those.

## 4. Limits known before

- They are three corrections of one application. It says nothing of another business.

## 5. The first of the two (2026-12-27)

`idea-shown`: [`data/marks.csv`](data/marks.csv).

| | Rules without help, of 123 | Dangers without help, of 40 | Rules with help | Dangers with help |
| --- | --- | --- | --- | --- |
| Corrected | 8 | 5 | 101 | 38 |
| **The same, with its calls repaired** | **98** | **38** | 98 | 38 |

It meets the three lines, each at its edge: 98 and it asked for 98; it loses 3 rules (`t047`, `t060`, `t069`) and 3 were allowed; 0.38 dollars to repair, and the calls were already written. What it gives with help and without it is now the same, test by test. The second is missing.

## 6. The second (2026-12-27)

`idea-marks`, in the same file of marks.

| | Rules without help, of 123 | Dangers without help, of 40 | Rules with help | Dangers with help |
| --- | --- | --- | --- | --- |
| Corrected | 56 | 23 | 72 | 32 |
| The same, with its calls repaired | 55 | 23 | 71 | 32 |

- **Without help, at least 72 less 3: no.** 55, and it asked for 69.
- With help it loses one rule (`t069`) and no danger, for 0.23 dollars.

So the rule is not met in both, and by it the station does not go in.

**What went wrong with the rule.** There are 25 tests that pass only with help here, and `idea` did not pass one of them before being corrected. They are steps that the application never had. The machine keeps what worked; it does not add what was missing. The rule took the distance between the two readings for damage of the correction, and in this application it was not that.

**The direct count, made after seeing the results.** Of the 37 tests that `idea` passes without help:

| Correction | Lost with it | Lost after the machine and the repair |
| --- | --- | --- |
| `idea-shown` | 30 | **0** |
| `idea-short` | 30 | **0** |
| `idea-marks` | 0 | 0 |

It is what the station is for, and it is clear. It is also a measure chosen by whoever had seen the numbers. The assistant proposes to take it as the rule from now on, in another application: *of what passed before the correction, 2 tests at most are lost after the station, where at least 8 had been lost.*

