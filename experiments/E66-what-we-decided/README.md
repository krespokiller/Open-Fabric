# E66: tell the owner what was decided for them

**Not decided yet: designed on 2026-12-28, before any talk, build from a talk or correction in these two businesses.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Two businesses that no station has seen: theatre and campsite |
| Proposed by | The assistant, on 2026-12-28. The owner has not confirmed it |
| Dates | 2026-12-28 |

## 1. Question

In [E65](../E65-new-businesses/README.md) what brought down most tests was what the builder forbade or closed by itself. It was shown to the client among more than a hundred lines, and they let it pass. If they are shown only what was decided without their asking, apart and first, do they catch it? And is it worth more than the long grid, for less?

## 2. What is tried

| Arm | What it is |
| --- | --- |
| `talk` | The talk with the client and the build, as in E65 |
| `decided` | From `talk`: a session goes through the code and writes [what the order does not say](../../bench/line/requests/decided.md), the client marks it, and a session corrects |
| `grid` | From `talk`: the grid, its lines, the marks and the correction, as in E65 |

Two talks in each business, so four servers, each with `talk` and `decided`. `grid` goes only on the first server of each business, for the money. The station that gives the calls back is not used in either: in E65 it undid what the client had asked for.

The request was put to the test in two businesses of E65, driving and laundry, before this (0.25 dollars). There it was changed once: one decision in each line, both ends of a window, what nobody can do any more after something closes by itself, and nothing that the order already says. In its last form, two readers counted 25 and 50 lines, in place of 117 and 101; about 23 and 41 were really not in the order. In driving, the three that went against the business were marked. In laundry, 10 of 13. The other three are one same refusal, of which the material says only half.

## 3. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | Each business is built once from an order that says everything, and has to pass 95%. Besides, before anybody built from them, somebody apart looked in both for what the exam needs and no text says, which is what failed in laundry |
| They are not wholly new | They were used before to try interviews and exams, and campsite for builds of other trials. No station after the build was designed with them |
| Few servers | Four, and two with the grid. Only large differences are read, and the comparison with the grid says little |
| The money | The sum is looked at before each session, with the controls inside, and nothing more starts from 2.75 dollars on |

## 4. Rule, fixed now

Rules and hazards together, each server with its share.

1. **The station is taken** if `decided` is above `talk` by 6 points or more in the mean of the four, above in at least 3 of them, and none loses more than 5 of the tests that passed.
2. **It takes the place of the grid** if, besides, in the two servers that have both it is not more than 3 points under it in the mean, with half the lines or fewer. If it is above `talk` and more than 3 under the grid, both stay on the bench and the next question is one after the other.
3. **The goal**, 90%, is said apart: reached or not by the mean of `decided`.
4. 3 dollars at most, all included except the 0.25 of before.

**What the assistant expects:** `talk` 72%, `decided` 80%, `grid` 79%. The first yes, the second yes, the goal no.

## 5. What went wrong in the first run, written on 2026-12-28 before repeating anything

Two sessions worked at the same time in a machine that was running out of memory, and the system killed 19 processes. Six servers could not be compiled for their exam, and eight sessions had commands killed while they worked: the build from the second talk in both businesses, three corrections of `decided` (theatre 1, theatre 2, campsite 2), one of `grid` (campsite 1), and the two sessions that made the grid. That is a failure of the machine and says nothing of the stations.

**What is repeated**, chosen by that fact and not by any result: every session of `talk` and `decided` in which something was killed, and what comes after it. So, theatre 2 and campsite 2 from the build on, with the same talks, and the correction of theatre 1 with the same list and the same marks. One at a time, and nothing starts with less than 1.3 GB free. The first ones stay in the data and in the sum of the money; the repeated ones carry a `b`.

**What is not repeated:** the grid, in either business. The money left does not reach for it, so rule 2 has no answer here, and the station can only be taken or not against `talk`.

When this was written, two servers had an exam that counts for `talk` (theatre 1, 28 of 58 and 15 of 28; campsite 1, 38 of 58 and 28 of 28) and one for `decided` (campsite 1, 47 of 58 and 28 of 28).

**The first repetition was hurt too, written on the same day before the second.** The commands of this machine have a limit of their own, 13.4 GB, lower than the total that the guard was looking at. It killed commands in the correction of theatre 1 (`1b`) and in the build of theatre 2 (`2b`), which was stopped half way without an exam; campsite 2 had not started. By the same rule the three are done again, with a `c`. The guard now looks at the real limit and asks for 2.5 GB free, 169 compiled folders of finished trials were deleted with the owner's permission, and each server deletes its own after its exam. What the stopped one cost is not known and is counted as 0.10 dollars.
