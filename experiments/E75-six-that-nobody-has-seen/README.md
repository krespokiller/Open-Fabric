# E75: six businesses that nobody has seen

**Running.** The law that says whom a refusal binds (E73) and the client who answers each no of the application (E74) were made looking at the same five servers. Here they meet six businesses that no part of the line has seen.

| Field | Value |
| --- | --- |
| Status | `running` |
| Thesis | None: it chooses what stays in the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Six businesses: pharmacy, hostel, repairs, coworking, catering and schoolbus. The client is played by a model |
| Proposed by | The assistant, on 2026-12-29. The owner has not confirmed it |
| Dates | 2026-12-29 |

## 1. Question

On ten servers of seven unseen businesses the line gave 77.0% as a mean, and some of them fell under 35% because of one refusal put on whoever should not have it ([E72](../E72-how-much-is-chance/README.md)). In tuning, the law and the client's answers lifted the lowest from 25% to 89% and moved the others little. **Does that hold where nobody has looked? Does the line stop having servers that fall?**

## 2. What is tried

One talk and one sheet for each business, the same for both arms.

| Arm | What it is |
| --- | --- |
| `plain` | The line as it was: the order of the sheet, and a server |
| `heard` | The same order with the law of [`bound.mjs`](../../bench/line/bound.mjs), a server, the list of each no taken from its code, the client's answer to each line, and one session that corrects |

The server of `heard` is examined twice, before the list and after the correction, so that the law and the list are told apart.

`heard` goes first in the six, and `plain` after. If the money ends, what is missing is a comparison and not the answer to the question.

## 3. Rule, fixed now

Rules and dangers together, each server with its share. A difference of less than 5.6 points between two arms of six cannot be told from chance (E72).

1. No server of `heard` ends under 75%.
2. The mean of `heard` is above the one of `plain` by 5.6 points or more, over the pairs that there are, which have to be five at least.
3. The correction does not take more than 3 points from any server.

- **The three hold:** both stay in the line.
- **1 and 3 hold, and 2 does not:** they stay as a net against servers that fall only if some server of `plain` falls under 75% and its pair does not. If none falls, there was nothing to catch, and it is said so: the trial has not shown that they are of any use.
- **1 or 3 fails:** they are not taken as they are.

**The goal of 90%** in the mean is said apart, reached or not.

3 dollars at most in all. The whole cost of each piece of work is set aside before it starts: 0.45 for a `heard` with its talk, and 0.2 for a `plain`.

**What the assistant expects:** `plain` 78%, `heard` 85%, no server under 75%, and the goal not reached. It has been too optimistic nearly every time.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The exams are at fault | Each passes a sound server, twice and in reverse, and sees every planted fault. They have to give the same on the seven days of a week and at two hours: an earlier one did not |
| The material is at fault | Before anything runs, a reader who is not the author goes through every test with the order that says everything and the annex, and says which ones a careful builder could not pass. In E69 this control was one more server for each business. There is no money for it here, so it is weaker, and it is told |
| The author helps the line | The authors know nothing of the law nor of the list. They were told to write each business as it would be |
| The assistant tunes on them | The assistant reads counts only until the six are finished. Nothing in the line changes meanwhile |
| The day | All the exams of one business are done on the same date |
| The machine | A session in which something is killed, or that runs out of disk, is done again, whatever its result |

## 5. What it will not say

The client is a model that has its file in sight, and answers every line without tiring. That a person would do the same has not been tried. The servers have no screens.

## 6. The controls, written while the first two businesses were talking

A reader for each two businesses, who had not written them, went through the 539 tests ([`data/readers.csv`](data/readers.csv)). **510 were fair and 29 were not**: 25 accepted only one of two readings that the texts allow, and 4 asked for something that no text said. None depended on the clock.

- **20 of the 29 were of repairs, from three causes.** A sound server that had read one sentence in the other way would have lost up to 20 tests of 94, and it would have been counted as a fault of the line.
- They went back to their authors, who put right the text when the owner has a fixed way, and the test when the business does not mind. After that, each exam was proved again with its sound server, its planted faults and the seven days.
- No business starts before its own exam has been put right and proved again.

The harness knows the six exams from today: 331 unit tests, 7 of them skipped and 1 that failed because the assistant had not said where the package `pg` was, and that passes when it is said; the selftest ends well.
