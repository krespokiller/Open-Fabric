# E78: the four questions, in five businesses that had no part in choosing them

**Not taken. The mean of the five goes from 86.4% to 85.0%: four rise or stay, by 2.6 points in their mean, and one falls 17.4.** With the four apart of [E77](../E77-asked-once-for-each-thing/README.md), nine pairs, -0.4. Designed on 2026-12-29, before anything was asked or built, with eight of the ten pairs of E77 in sight. Reported the same day.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Campsite, driving, laundry, lockers and theatre. The client is played by a model |
| Proposed by | The assistant, on 2026-12-29. The owner has not confirmed it |

## 1. Question

In E77 the four questions lift the businesses that they were chosen looking at by 13.5 points, and the four others by 0.9. Either they were cut to the measure of the first ones, or the others had bad luck: a reader puts 12 of the 23 tests that they lost down to chance, 9 of them to one line of code. More businesses apart say which.

## 2. What is compared

A new talk and a new sheet for each business, the same for both arms, and one server in each arm.

| Arm | What it is |
| --- | --- |
| `law` | The order of the sheet, with the law of `bound.mjs` |
| `asked` | Besides, the answers of [`every.mjs`](../../bench/line/every.mjs), third version |

The third version changes two things for what the reader of E77 found. For each list it is also asked who must not see something that is in it. And it is written with the answers that none of them takes out of a list what the technical part says is there: one false answer of that kind lost 4 tests.

The five were used in the first trials of the line (E65 to E67), when neither the sheet nor the law was there. Their exams and what their client knows are the ones of then. Nobody has looked at what they lose today.

## 3. Rule, fixed now

Rules and dangers together, each server with its share.

1. **It is taken** if the mean of the five pairs rises 6.1 points or more, which is what can be told from chance with five ([E72](../E72-how-much-is-chance/README.md)).
2. Between 3 and 6.1, it is looked at together with the four apart of E77, nine pairs in all, told as what it is: two versions of the same station. It is taken if the nine rise 4.6 or more. If not, undecided.
3. Under 3, it is not taken, and what E77 gained in the other six is put down to the cut.
4. 3 dollars at most. What each piece costs is set aside before it starts: 0.40 for `law` with its talk and sheet, 0.25 for `asked`. The two of a business go one after the other, so that no pair is left by halves.

**What the assistant expects:** 6 points. It has been too optimistic nearly every time.

## 4. Controls

The exams passed their sound servers and their planted faults when they were made. The builder is the same, and each pair is examined on the same day. A session in which something is killed is done again, whatever its result. The assistant reads counts only.

## 5. Results

All examined on one Tuesday. [`data/score.mjs`](data/score.mjs) makes the table. Nothing was killed, and the audit of the builders is clean. 2.67 dollars.

| Business | `law` | `asked` | Difference | Won | Lost |
| --- | --- | --- | --- | --- | --- |
| Campsite | 90.7% | 90.7% | 0.0 | 3 | 3 |
| Driving | 84.3% | 91.0% | 6.7 | 9 | 3 |
| Laundry | 73.9% | 56.5% | -17.4 | 6 | 22 |
| Lockers | 88.0% | 89.2% | 1.2 | 5 | 4 |
| Theatre | 95.3% | 97.7% | 2.3 | 2 | 0 |
| **Mean** | **86.4%** | **85.0%** | **-1.4** | 25 | 32 |

Laundry stopped before it began, because what was set aside for theatre left no room under the 3 dollars. It was started again when theatre had ended, with the other four results known. The set of five was fixed before, and leaving it out would have changed the verdict's number and not the verdict: the other four rise 2.6, also under 3.

## 6. Verdict

**Under 3: the four questions are not taken**, and what E77 gained in the six of tuning is put down to the cut. The assistant expected 6 points.

`every.mjs` stays in the repository and out of the line.

## 7. What it says of the line

- The line as it was, with the law and nothing else, gives 86.4% in these five, and 90% or more in two. They are not businesses that it had never met: the first trials of the line used them.
- In every trial since E67 one server or two fall by 8 to 20 points, in one arm or in the other, and that decides the mean. Adding facts to the order does not stop it and may bring it on. What is lost in laundry is being read, with the lowest servers of the earlier trials, to see what they have in common.

## 8. Limits

- One build in each arm. The spread of the five differences is 9.3 points, so the error of their mean is 4.2: that the questions do harm is not shown either.
- The client is played by a model.

## 9. Added on 2026-12-29: why laundry fell

A reader put every fault right in copies until both servers passed everything ([`causes.csv`](data/causes.csv)). In `asked`, **one cause takes 35 of the 40 tests lost**: a refusal about dates that the builder added and nobody asked for. The tests do not ask about it; they cannot walk if it is there, and the order that the builder had does not settle whether it may be ([E81](../E81-the-noes-of-ten-servers/README.md), section 7). So the 17.4 points are one decision and not many faults, and they say little of the four questions. The verdict does not change: the other four rise 2.6, under the 3 of the rule.
