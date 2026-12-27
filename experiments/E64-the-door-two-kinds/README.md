# E64: the door, for two kinds of thing only

**Not taken, by one of its five lines. It mends what E62 failed: it keeps 41 of the 46 tests that a correction wins, where the first cut kept 23. But marketplace-1 fell to 17%, and with it the mean stays at 73.3%, where 76.8% was asked for. A session has to see that something goes through the door, and one of eight did not.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a piece of the line |
| Scope | Claude Code with Haiku, Next.js, the eight servers of [E62](../E62-the-door/README.md) |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In E62 the door kept every server standing and lost half of what the corrections win, because its guide let those of before do things that the owner wanted to stop. If only two things go through it, a datum that the call does not bring and a step that had to be done before, does it keep the first and stop losing the second?

## 2. What is tried

The second cut of [`pieces/door`](../../bench/line/pieces/door/README.md):

- each rule says its kind, `datum` or `step`, and there is no other;
- the guide says what is refused to everybody, and the question to know which it is;
- the two addresses of whoever is in charge come made (`panel`);
- closing a rule works before anybody has met it.

One arm, `door2`, with [its request](data/request-door2.md), on the same eight servers, the same list and the same answers. It is compared with `plain` and with `door` of E62, made hours before by the same script and with the same model.

## 3. Controls

| Risk | What is done |
| --- | --- |
| One correction of each server, and two sessions never do the same | It is the great limit. In E62 the same server gave 77% and 96% with two requests that hardly differed. Only the sum of the eight is read, never one of them |
| What was written after seeing which tests failed | The assistant has seen how many and which numbers, never their content. The reader of E62 gave kinds, not rules |

## 4. Rule, fixed now

The one of E62, with its numbers. **The door goes into the line** if:

1. one server at most loses 8 tests or more;
2. the mean is at least 8 points above the start (76.8% or more), and not under `plain` (62.2%);
3. it wins at least 85% of the 46 tests that `plain` won where it did not fall;
4. in at least 6 of the 8 servers a reader finds that only a datum or a step goes through the door, that what the owner made required is asked from whoever knows the new version, and that whoever is in charge can see it and close it; or that there was nothing of that kind;
5. it costs 1.5 dollars at most.

If it fails only by the third, and by chance or not cannot be told, it is not run again on these servers: they are already too well known.

**What the assistant expects:** 82%, and the third line at its edge, between 36 and 42 of 46.

## 5. Results (2026-12-27)

Eight corrections, 1.03 dollars. Marks in [`data/marks.csv`](data/marks.csv).

| Server | Before | `plain` | `door` (E62) | `door2` | Lost | Won |
| --- | --- | --- | --- | --- | --- | --- |
| salon-1 | 56% | 64% | 65% | 65% | 1 | 10 |
| salon-2 | 62% | 83% | 83% | 74% | 2 | 13 |
| payouts-1 | 76% | 84% | 78% | 84% | 0 | 7 |
| payouts-2 | 76% | 77% | 96% | 98% | 0 | 18 |
| lending-1 | 80% | 85% | 77% | 80% | 4 | 4 |
| lending-2 | 77% | 5% | 83% | 86% | 0 | 7 |
| marketplace-1 | 67% | 17% | 78% | 17% | 46 | 4 |
| marketplace-2 | 57% | 83% | 72% | 83% | 0 | 22 |
| **Mean** | **68.8%** | **62.2%** | **79.3%** | **73.3%** | | |

| Asked for | Result | Met |
| --- | --- | --- |
| One server at most loses 8 or more | one, marketplace-1 | yes |
| A mean of 76.8% or more | 73.3% | **no** |
| 85% of the 46 tests that `plain` won where it did not fall | 41, 89% | yes |
| In 6 of 8, only a datum or a step goes through it, and it can be seen and closed | 6 of the 7 that were read. payouts-1 was not ready when the reader looked, and was not read | yes |
| 1.5 dollars at most | 1.03 | yes |

The assistant expected 82%, and between 36 and 42 of the 46.

**What a reader found** (a session of another model, from the code). No server puts permissions, amounts or states through the door any more. In one of them, one of the two rules is something that the owner had not asked for. What went through can hardly ever be completed later, though the guide asks for it.

**Why marketplace-1 fell.** The first order of the exam is refused, and nearly all the rest hangs from it. What is asked for now is a certain content inside a field that already existed. The owner had told the fact of the business, and had not asked for it to be required in the call. The first plan of the session put it through the door. Then the conversation was summed up, the summary said that it should probably be refused, and that is what was written. That the summary was the cause is an inference of the reader.

**What it leaves for the line.** The two cuts fail in the same place: before anything breaks, somebody has to guess that it will. There is a machine that does not guess, [`keep.mjs`](../../bench/line/keep.mjs): it makes the calls that worked before and says which are refused now. In E59 it found these cases, and in E63 none was left after it. So the next trial would be the other way round: correct freely, let the machine say what broke, and use the door only for that. It will not be on these eight servers, as the rule above says. It is proposed by the assistant and is not tried yet.

In one archive the text of the session named a folder of the machine, and it was replaced by `<work>`.
