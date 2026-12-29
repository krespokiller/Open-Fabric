# E75: six businesses that nobody has seen

**None of the six servers falls: the lowest ends at 75.8% and the mean is 84.1%. Whether that is better than the line as it was, this trial does not say: the money ended with one pair of the five that the rule asked for. The goal of 90% is not reached.** Reported on 2026-12-29.

The law that says whom a refusal binds (E73) and the client who answers each no of the application (E74) were made looking at the same five servers. Here they meet six businesses that no part of the line has seen.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 7. Results

The six in one day, a Tuesday. [`data/score.mjs`](data/score.mjs) makes the table. Rules and dangers, and the share of the two together. Nothing was killed in any session, and the audit of the builders is clean.

| Business | With the law | After the client's noes | Won | Lost | `plain` | Lines read by the client | Theirs | Should not be | Never thought of |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pharmacy | 50/57 29/32, 88.8% | 50/57 29/32, 88.8% | 0 | 0 | 50/57 28/32, 87.6% | 75 | 71 | 1 | 3 |
| Hostel | 47/56 27/30, 86.0% | 47/56 27/30, 86.0% | 0 | 0 | | 76 | 70 | 0 | 6 |
| Repairs | 42/60 25/34, 71.3% | 46/60 27/34, 77.7% | 8 | 2 | | 33 | 27 | 5 | 1 |
| Coworking | 41/60 27/31, 74.7% | 42/60 27/31, 75.8% | 1 | 0 | | 16 | 16 | 0 | 0 |
| Catering | 50/60 30/31, 87.9% | 50/60 30/31, 87.9% | 0 | 0 | | 26 | 26 | 0 | 0 |
| Schoolbus | 45/54 31/34, 86.4% | 46/54 32/34, 88.6% | 2 | 0 | | 38 | 34 | 2 | 2 |
| **Mean** | **82.5%** | **84.1%** | | | | | | | |

2.94 dollars in all. A server of `heard` came out at 0.46 with its talk, and for the twelve to fit under 3 it had to be 0.30, so of the six of `plain` only pharmacy was built. The next one did not fit under 3 dollars and the runner stopped.

## 8. Verdict

1. **Holds.** No server of `heard` ends under 75%. By little in coworking (75.8%), and in repairs only after the correction: with the law alone it was at 71.3%.
2. **Cannot be judged.** One pair, 1.1 points, where the rule asks for five.
3. **Holds.** The correction does not lower any server.

**The rule did not foresee this case**: it says what is done when 2 does not hold, and not when it cannot be looked at. So it is undecided whether the two are better than what there was. They stay in the line as a net, provisionally, because they lowered nothing and cost about 0.15 dollars for each server. That is a decision of the assistant and not what the trial shows.

**The goal of 90% is not reached.** The assistant expected 85% for `heard` and no server under 75%, and this time it was near.

## 9. Where the 86 tests that are left are lost

A reader who had written nothing of the line went back from each test to the talk ([`data/causes.csv`](data/causes.csv), 55 causes).

| Station | Pharmacy | Hostel | Repairs | Coworking | Catering | Schoolbus | All |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Not asked | 7 | 7 | 17 | 7 | 5 | 3 | 46 |
| Asked, and answered badly | 0 | 0 | 1 | 3 | 3 | 4 | 11 |
| Lost between the talk and the order | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| The order says two things | 3 | 1 | 0 | 0 | 0 | 0 | 4 |
| In the order, and not built | 0 | 1 | 0 | 2 | 0 | 2 | 5 |
| Built with a fault | 0 | 2 | 1 | 9 | 3 | 0 | 15 |
| The law or the correction | 0 | 1 | 2 | 0 | 0 | 1 | 4 |

- **Two of every three are lost in asking**, one of every four in building, and 4 of 86 because of what was on trial here.
- 23 of the 57 lost in asking come from four questions that would be the same in every business: the order of a list, how many things may be open at once, whether a day that has gone by can be written down, and what has to come before a step.
- For 13 of the 46 that nobody asked, the sheet had drafted the question or one near it, and the limit of 80 left it out.
- A list of the noes of the application cannot show a no that is missing, and most of these are that.

[E76](../E76-the-same-four-for-each-thing/README.md) goes on from here.

## 10. Limits

- One build for each business. Two builds of the same order differ by 3.9 points (E72), so coworking could have ended on the other side of 75%.
- That none falls is not proof that none will. In E72 two orders of five stayed under 67%: with a third of the businesses like that, six in a row without one happen by chance one time in eleven.
- The money was planned badly: the 0.45 set aside for each `heard` was right and the total was not. The comparison was the last thing to run, and it was the one that was lost. Known beforehand and written in section 2.
- The stations of the 86 tests are the judgement of one reader, who read the code and ran nothing.
