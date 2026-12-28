# E66: tell the owner what was decided for them

**Not taken, by a little: 76.7% with the list and 70.9% without it, 5.8 points where 6 were asked for.** It mended 21 tests and broke 1, with lists of 25 to 29 lines. What still fails comes mostly from the talk: points that nobody asked about, and one requirement that the workshop itself proposed.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 6. Results

All in [`data/marks.csv`](data/marks.csv). 86 tests in each server, 58 of rules and 28 of hazards. No command was killed in any of these.

| Server | `talk` | `decided` | Difference | Mended | Broken |
| --- | --- | --- | --- | --- | --- |
| Theatre 1 | 50.0% | 54.7% | 4.7 | 4 | 0 |
| Theatre 2 | 86.0% | 86.0% | 0.0 | 1 | 1 |
| Campsite 1 | 76.7% | 87.2% | 10.5 | 9 | 0 |
| Campsite 2 | 70.9% | 79.1% | 8.1 | 7 | 0 |
| **Mean** | **70.9%** | **76.7%** | **5.8** | 21 | 1 |

Told everything, both businesses pass 86 of 86.

By the rule of section 4:

1. **Not taken.** 5.8 points and not 6. It is above in 3 of 4 and none loses more than 5, so only the size fails.
2. **No answer.** The grid was not repeated.
3. **The goal of 90% is not reached**, in the mean or in any of the four.
4. 2.79 dollars, of which 0.21 are an estimate for two sessions that left no cost. About 1.3 of it went on sessions that the machine hurt or that came from one of them, the grid included.

The assistant expected 72%, 80% and a yes. It was wrong on the yes.

## 7. Where the rest is lost

Two readers, apart from who wrote this, looked for the root of each of the 80 tests that fail in the four corrected servers. They read and ran nothing, and were not sure of about half of the classes in campsite, so the counts are approximate.

| Where | Tests | What it is |
| --- | --- | --- |
| One requirement that the workshop proposed in the talk | 34, all in theatre 1 | The client said yes in passing, it went into the order as if it were theirs, and the server refuses whoever does not meet it. 26 of the 34 fail only for that. The list showed it and they let it pass |
| Points that nobody asked about | About 38 would pass if they had been asked and then built | In campsite, not one of the roots was asked about in the talk, and the client knew them all. Most are something that has to be refused and is not |
| The rest | About 8 | Said and built otherwise, or part of a mark that was done halfway |

Three things follow:

- **A list of what was decided does not show what is missing.** Reading the code brings out what it does, and most of what campsite lacks is what it does not do.
- **It leaves out part of the refusals that nobody asked for.** In theatre 2, most of what fails is that, and it was in no line.
- **The talk decides more than any station after it.** The same idea and the same client gave 50.0% and 86.0%. That talk had 35 question marks and the other 64. They are two talks, so it is only a clue.

## 8. What comes next

Proposed by the assistant on 2026-12-28: work on the talk and not on one more correction. That the order keeps apart what the client asked for and what the workshop proposed, that what has to be known for each action is asked before building, and that a refusal that nobody asked for is taken out and not consulted. It has to be tried in businesses that are not these two.

## 9. Limits

- Four servers, two businesses, one model, and a client who is a model too.
- The rule was missed by 0.2 points. With four servers that is not a difference: the reading is that the list helps something, and less than what is needed.
- They do not all come from the same run: campsite 1 is whole from the first, theatre 1 has its build from the first and its correction from the second repetition, and the other two are from the second repetition.

## Notes added later

**2026-12-28, from [E72](../E72-how-much-is-chance/README.md).** With four servers a difference under 6.9 points cannot be told from chance if each is built anew. This one was 5.8, with each server compared with itself, where chance is smaller by an amount that nobody has measured. So this trial could not decide whether the list helps. The verdict stays as it was written.
