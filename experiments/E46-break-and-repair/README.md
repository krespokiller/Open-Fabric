# E46: can the line find and repair its own faults?

**Not taken, by one check: the server goes from 73 to 77 of 92, and the rule asked for 78. Nothing is lost, and the worst fault, a deposit credited twice, is gone. The one that repairs puts right all that it is told; the one that breaks finds a third.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 4. Results (2026-12-27)

[`data/checks.csv`](data/checks.csv), by number of the check.

| Server | Pass, of 92 | Won | Lost | Dollars | Minutes |
| --- | --- | --- | --- | --- | --- |
| As it was delivered | 73 | | | | |
| Broken and repaired by the line | **77** | 4 | 0 | 0.47 + 0.67 | 8 + 9 |
| Repaired with the list of the examiner from outside | 86 | 13 | 0 | 0.68 and the examiner | |

By the rule: at least 78, **no, 77**. At most one lost, yes. Less than 1.20 dollars, yes, 1.14. **It is not taken.** The assistant expected 78.

- **To repair is not the problem.** All the findings of the first station that touch the exam pass now, and none of what worked was broken, in this case and in the one of the list from outside.
- **To find is.** The one that breaks named 4 of the 14 points as findings. Another it saw and left among the questions, because the order does not say it, and so nobody repaired it. It took for good two things that the order forbids or asks for.
- It costs more than the server itself (0.98), and it does take away the only fault that would have given money away.

**What it chooses.** The way to repair stays as it is. To find needs something else: more than one that breaks, each with a different eye, or checks that the workshop writes from the order before there is any code. Neither has been tried here.

## 5. Limits known before

- One application and one session of each.
- 80 of the 92 checks were written before looking at the code, and 12 after. The rule counts all.
- It measures what is examined. What it repaired outside the exam is told and does not count.
