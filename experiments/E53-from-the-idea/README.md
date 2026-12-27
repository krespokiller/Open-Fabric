# E53: from the bare idea, and a second round

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
