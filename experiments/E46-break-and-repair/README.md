# E46: can the line find and repair its own faults?

**Not decided yet: designed on 2026-12-27. The session that breaks had already ended; the one that repairs has not begun.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, one server of a large application that moves money |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

The server of a real order passed 73 of the 92 checks of an examiner from outside. With the list of that examiner, one session took it to 86. The line does not have that examiner. Can a session of the same model, asked to break it ([`break.md`](../../bench/line/requests/break.md)), take its place?

## 2. Design

The same server as it was first delivered. One session breaks it and writes what it saw. Another one repairs what is written ([`repair.md`](../../bench/line/requests/repair.md)). Neither has seen the exam or its result. Then the exam runs, the same 92 checks.

**What is already known, and was before writing the rule.** The one that breaks cost 0.47 dollars and 8 minutes. Of the 14 points of the examiner, 4 are among its findings and one more among its questions. One of them is the worst: a deposit that is credited twice. It found also things that are not in the list.

## 3. Rule, fixed now

The two stations enter the line if the server passes at least 5 checks more than before (78 or more), at most one that passed is lost, and both together cost less than 1.20 dollars.

**What the assistant expects:** 78, just on the line.

## 4. Limits known before

- One application and one session of each.
- 80 of the 92 checks were written before looking at the code, and 12 after. The rule counts all.
- It measures what is examined. What it repaired outside the exam is told and does not count.
