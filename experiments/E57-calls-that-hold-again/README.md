# E57: the machine of the calls, in two more applications

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
