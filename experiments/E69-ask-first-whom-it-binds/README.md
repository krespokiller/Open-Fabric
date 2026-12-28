# E69: ask first whom each limit binds

**Not taken: from 83.1% to 84.8%, above in two of the four and below in the other two. What had looked like a gain of 17 points in tuning is not there in businesses that the line has not seen. The goal of 90% is not reached.** Reported on 2026-12-28.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Four businesses that nobody in the line has seen: courier, daycare, florist and gym |
| Proposed by | The assistant, on 2026-12-28. The owner has not confirmed it |
| Dates | 2026-12-28 |

## 1. Question

[E68](../E68-a-client-who-does-not-invent/README.md) took the sheet of questions into the line and left it at 72.9%. More than half of what still failed came from two holes: a limit written for one kind of person and put on another, and a step that the workshop had put in the order by itself. If the sheet asks that first, puts the order right with the answers, and what is the same in every business is a finished piece, does the line reach 90% in businesses that it has not seen?

## 2. What changes

In the sheet, with `--first` ([`sheet.mjs`](../../bench/line/sheet.mjs)):

1. **Whom each limit binds.** Every action that two or more kinds of person can do, with the limits of the order one by one. It goes first and nothing cuts it.
2. **What the workshop put in the order by itself**, asked as an open question.
3. **Four questions that are the same in every business**, with its names put in: what goes first in each list, from when each thing counts, what somebody can have twice at once, and how it is rounded.
4. At the end, what nobody asked.
5. **The order is put right line by line.** Before, the answers were only added below, and the order went on saying what the client had denied.

And a piece, [`turns`](../../bench/line/pieces/turns/README.md): everything that writes in the database does it one at a time, so that two people who press at once never both get the last place.

They are tried together, because the question is how far the line gets. What each one gives by itself is not known from this trial. Of the piece, the tests of calls at the same moment are counted apart.

## 3. What is tried

| Arm | What it is |
| --- | --- |
| `sheet` | The line as E68 left it: talk, sheet, build |
| `front` | From the same talk, the new sheet, and the build with the piece |

One talk in each business, four pairs. The client is the one of E68, who is put side by side with their file before being heard, in both arms.

**What was tried before, on talks of E68 that are used up.** It is tuning and proves nothing: the changes were made by looking at why these same servers failed.

| Pair | `sheet` in E68 | First cut | With the order put right | As it is now |
| --- | --- | --- | --- | --- |
| Vet 1 | 25.6% | 86.7% | | |
| Building 2 | 86.2% | 93.1% | | |
| Rides 1 | 66.3% | 65.1% | 87.2% | |
| Vet 2 | 74.4% | | 78.9% | 91.1% |
| Foodbank 1 | 94.3% | | 86.2% | 93.1% |

It cost about 2.20 dollars, and three sessions more that were left half done when the disk in memory ran out of room.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | Each business is built once from an order that says everything, and has to pass 95% |
| The exams are at fault | They are new. Each passes a sound server, twice and in reverse, and sees every planted fault |
| The author helps the new sheet | The authors know nothing of it. They were asked to write each business as it would be, without thinking of what would favour or hurt a line |
| The machine | A session in which something is killed, or that runs out of disk, is done again, whatever its result |

## 5. Rule, fixed now

Rules and hazards together, each server with its share.

1. **It is taken** if `front` is above `sheet` by 6 points or more in the mean of the four pairs, above in at least 3 of them, and none ends with more than 5 tests fewer than its `sheet`.
2. **The goal**, 90%, is said apart: reached or not by the mean of `front`.
3. 3 dollars at most, with the controls and without the tuning. Nothing starts from 2.75 on.
4. Told together with the result: how many questions each sheet asks, and how many answers say something.
5. A business whose control does not pass 95% at the second try is left out. With three pairs, it has to be above in the three.

**What the assistant expects:** `sheet` 73%, `front` 85%. The first yes, the goal no. It has been too optimistic nearly every time.

## 6. The controls, written while the first pair was talking

| Business | Control |
| --- | --- |
| Courier | 83 of 84 |
| Gym | 80 of 80 |
| Daycare | 76 of 82 at first, 78 of 82 (95.1%) with two tests of its exam put right |
| Florist | 82 of 83 |

**Daycare did not pass at the first try.** Its author went through the six tests. Four are the builder's, with the text plain. In two, the exam asked for more than the texts say; both were put right in the exam and proved again with its beds. The texts did not change, so the same server was judged again and not built anew. The first marks are kept in `data/raw/daycare-whole-first-exam.exam.txt`.

**One sentence was added to what the client of courier knows**, about a report that could be read in two ways, when the talk of its pair had already begun. The talk is one for both arms, and both sheets were made afterwards, so the two arms have the same.

## 7. Results

All in [`data/marks.csv`](data/marks.csv). Nothing was killed for lack of memory or of disk in any session. The four controls pass.

| Pair | `sheet` | `front` | Difference | Won | Lost |
| --- | --- | --- | --- | --- | --- |
| Courier | 81.0% | 85.7% | 4.8 | 11 | 7 |
| Daycare | 95.1% | 87.8% | -7.3 | 2 | 8 |
| Florist | 67.5% | 83.1% | 15.7 | 18 | 5 |
| Gym | 88.8% | 82.5% | -6.2 | 1 | 6 |
| **Mean** | **83.1%** | **84.8%** | **1.7** | 32 | 26 |

By the rule of section 5:

1. **Not taken.** 1.7 points where 6 were asked for, above in 2 of 4, and daycare ends with 6 tests fewer, where 5 was the limit.
2. **The goal of 90% is not reached** by either arm. One server of the eight passes it, and it is of the arm `sheet`.
3. 2.88 dollars, controls included. The last build began below 2.75.
4. Both sheets ask about the same, and most of the answers say that there is no rule:

| Pair | `sheet`: questions, say something | `front`: questions, say something |
| --- | --- | --- |
| Courier | 80, 32 | 74, 23 |
| Daycare | 80, 26 | 78, 12 |
| Florist | 80, 23 | 78, 24 |
| Gym | 80, 11 | 75, 16 |

The assistant expected 73%, 85% and a yes. It was right about `front` and wrong about the rest. The tuning gave 17 points because it was done on the servers whose faults it was made to put right.

These businesses came out easier than the ones of E68, where the same arm `sheet` gave 72.9%. The two means cannot be put side by side.

## 8. Why

Two readers, apart from who wrote this, went through the four pairs. They read the code and the texts and ran nothing, so the counts are approximate.

**What `front` won: 32 tests.** 15 in florist, 14 of them from one exception: the question of whom each limit binds got it, and putting the order right wrote it in. The other 17 come from the common questions, the questions of each action and, two of them, chance.

**What it lost: 26 tests.**

| Cause | Tests | What happened |
| --- | --- | --- |
| The old sheet asked it and the new one did not | 10 | The new questions took the place of others |
| A new question was answered wrong | 8 | Two of the new questions ask several things at once, and the simulated client got lost in them |
| Chance | 5 | The two texts say the same |
| A rule cancelled by "no rule" | 3 | A question about a detail got "no rule", and that took away the rule itself |

- **What is written plainly is built.** In daycare and gym no test of the four servers fails with a plain sentence of the order behind it, and in courier one at most. In florist there are five. So an inspection against the order would find almost nothing, and what is missing is missing from the paper.
- **The piece of turns lost nothing and won nothing that shows here.** In the two pairs of courier and florist, neither the wins nor the losses come from it.
- **In `front`, "no rule" also holds the questions that got no reply**, 16 of 75 in gym and 10 of 78 in daycare. It is a fault of the station.

## 9. What comes next

Proposed by the assistant on 2026-12-28: not to ask more, but to read to the client how their business is going to work, in short sentences and also in what nobody has spoken of, and that they touch what is not so. It is less work for them than answering, and the builder finds everything decided and written.

## 10. Limits

- Four pairs, one build in each arm, one model, and a client who is a model too.
- Four pairs are few to see a difference of 6 points: two builds from the same text differ by several tests.


## 11. Note of 2026-12-28, after the report

The author of gym went through its material again and found four points that its exam checks and that the client's file left open. None of the tests named fails in either server of gym. The file says them from now on.

## Notes added later

**2026-12-28, from [E72](../E72-how-much-is-chance/README.md).** With four pairs a difference under 6.9 points cannot be told from chance. This one was 1.7, and the rule asked for 6, which is also less than what the trial could see. So it could not decide: it does not show that `front` is useless. The 95.1% of the first daycare, against which `front` lost 6 tests, was the highest of four builds with a mean of 89.3%. The verdict stays as it was written.
