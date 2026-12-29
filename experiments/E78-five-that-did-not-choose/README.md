# E78: the four questions, in five businesses that had no part in choosing them

**Running.** Designed on 2026-12-29, before anything was asked or built, with eight of the ten pairs of [E77](../E77-asked-once-for-each-thing/README.md) in sight.

| Field | Value |
| --- | --- |
| Status | `running`, exploratory |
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
