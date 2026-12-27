# E53: from the bare idea, and a second round

**The interview goes from the beginning of the line: from the bare idea, shown once and corrected, the application passes 101 of 123 rules and 38 of 40 dangers, more than with any interview tried.** The second round gives 3 rules and is not worth its price. Without the help in the set-up of the examination both give 8, because the correction changed how the server is called, again. And the client of these tests writes 200 words for each part, which a person will not do: [E54](../E54-two-sentences/README.md).

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, the large application of [E49](../E49-one-builder/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

To show what was built and let the client correct it gave more than the long interview ([E52](../E52-show-it-built/README.md)). Two questions follow, and both change what a person lives when they arrive:

- **Is the interview needed?** Somebody could arrive with an idea and have something to look at in twenty minutes, before being asked anything.
- **Does a second round go on giving**, or did the first take all that the client has?

## 2. Design

| Arm | From where | Steps |
| --- | --- | --- |
| `idea` | The bare idea, in a few lines, and the annex with the names of the calls | One session |
| `idea-shown` | `idea` | Shown, corrected |
| `plain-shown-2` | `plain-shown` of E52 | Shown again, with what was said the first time, and corrected |

The same client, the same examination of 163 tests with the same help in its set-up, and the same limits of money in each session. Two requests change after E52: the one that shows is told not to repeat what has been seen, and the one that corrects is told not to break the calls that others already make.

## 3. Rule, fixed now

- **The interview goes from the beginning of the line** if `idea-shown` passes at least 91 of 123 rules, that is, 5 at most fewer than `plain-shown`.
- **There is a second round** if `plain-shown-2` passes at least 8 rules more than `plain-shown`, loses 3 at most, and costs 2.50 dollars at most.

**What the assistant expects:** `idea` 45, `idea-shown` 80, `plain-shown-2` 105.

## 4. Limits known before

- One application, once for each arm.
- The annex says names of things, and so it tells `idea` something of what the business has.
- The limits of E52: a client that is a model and reads everything.

## 5. Results (2026-12-27)

[`data/marks.csv`](data/marks.csv): each test by its number, in the two readings.

| | Rules, of 123 | Dangers, of 40 | Rules as it is, without help | Dollars, in all | What it asks of the client |
| --- | --- | --- | --- | --- | --- |
| `idea` | 40 | 28 | 26 | 1.0 | A few lines |
| **`idea-shown`** | **101** | **38** | 8 | 2.9 | A few lines, 10 parts to read and 2,176 words of answer |
| `plain-shown` ([E52](../E52-show-it-built/README.md)) | 96 | 32 | 8 | 3.2 | 8 rounds, 10 parts and 1,557 words |
| `plain-shown-2` | 99 | 32 | 8 | 5.0 | The same, 8 parts more and 836 words |
| `parts` ([E49](../E49-one-builder/README.md)) | 89 | 36 or 37 | 35 | 1.2 | 38 rounds |

By the rule:

- **The interview goes from the beginning: yes.** 101, and it asked for 91. The correction won 71 tests and lost none.
- **A second round: no.** 3 rules more, and it asked for 8. It lost none and cost 1.82.

The assistant expected 45, 80 and 105.

**Why the first can be better without an interview.** It may be chance: each arm is one application, and 101 and 96 are near. It may also be that the more is said before, the less room is left in what is shown for what was not said. This does not tell them apart. What it does say is that eight rounds before building added nothing that could be seen here.

**The calls broke again.** The request already said that a call made today is made in the same way tomorrow. In `idea-shown` the session wrote again its own copy of the sheet that says how the server is called, and then complied with it: the request told it to bring the order up to date, and the sheet was inside the order. In `plain-shown-2` the owner had said that a key common to all must not exist, and it was taken away, as they asked. The first is a fault of the request and is corrected in [`correct.md`](../../bench/line/requests/correct.md). The second is a decision that the owner has a right to take, and the examination counts it against them.

**About the help.** It grew again after seeing these results, by somebody apart and with the same limits as in E52: the same for all the arms, nothing for the tests about that step, nothing that covers a wrong rule of the business. One such in `idea` was left failing. The reference passes everything. Whoever does not trust the help has the column without it, in which these applications are worse than those of any interview.

**What has not been tried.** That it is so in another application, and with somebody who answers little.
