# E79: turns that a program puts in

**Not taken. In the 24 servers that decide, the turns win 3 tests and lose 1: from 81.9% to 82.0%. In the four where the cause was found, they win 10.** Designed and reported on 2026-12-29.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it qualifies a piece of the line |
| Scope | 28 servers without screens that Claude Code with Haiku had already written, Next.js and `pg`, eleven businesses |
| Proposed by | The reader of [E77](../E77-asked-once-for-each-thing/README.md) found the cause. The assistant wrote the piece, the design and the rule |
| Dates | 2026-12-29 |

## 1. Question

Of the 44 tests that the ten servers of E77 lose and their pairs do not, 12 are lost because two people press at the same time. The reader tried one lock for every transaction in four of those servers, by hand, and it gave back all 11 of the tests of that kind.

The line already had a piece for it, `turns`, but whoever writes the server has to know it and use it in each address. These servers have one place where the pool of connections is made, and almost everything that they write goes through a connection of its own. So a program can put the turns in after the server is written, with one file and one line, and without a model.

**Does it give back those tests in servers in which nobody looked, and does it break anything?**

## 2. What is compared

The same server, examined twice on the same day:

- `as-it-is`: what the session left.
- `turns`: the same, after `node line/turns.mjs --project DIR`.

It is the whole server and not a new build, so chance of the build is not in the difference. What is left of chance is that of the exam: [E72](../E72-how-much-is-chance/README.md) measured it in the same way.

**Material:** every server of the last line that is kept whole: the ten `asked` and gym's `law` of E77; the six `law` of [E75](../E75-six-that-nobody-has-seen/README.md) and its `plain` of pharmacy; and the ten `law` of [E73](../E73-whom-a-refusal-binds/README.md). None was left out for its result.

**Four are of tuning**, because the reader saw there what the lock did: catering, schoolbus, coworking and pharmacy of `asked`. The other **24 are apart**, and only they decide.

## 3. Rule, fixed now

It is taken, and enters the line for every server, if in the 24 apart:

1. it wins at least 10 tests, and at least three for each one that it loses;
2. no server loses 3 tests or more;
3. the exams take at most 10% longer in all.

If it wins fewer than 10 and loses none, it is given as undecided and not as good. A test that changes against it is examined once more in both arms, and both results are published.

**What the assistant expects:** 25 won, 1 lost, no server hurt.

## 4. Controls

| Risk | What is done |
| --- | --- |
| Some exams depend on the day | Both arms are run one after the other today, and the earlier results are not used |
| The gauge is not steady | The changes against are repeated |
| The turns are not really in | `turns.mjs` says in which file it put them and how many writes stay outside, and that is published. It has its own tests with a false `pg` |
| It only hides that the server is slow or stuck | The seconds of each exam are kept. They measure an exam and not a busy day: how much one business can grow with turns is not answered here |

## 5. Results

[`data/score.mjs`](data/score.mjs) makes them from [`data/raw`](data/raw). 56 exams on one Tuesday, no model, no money.

| Servers | As it is | With turns | Won | Lost | Seconds of exam |
| --- | --- | --- | --- | --- | --- |
| **Apart (24)** | **81.9%** | **82.0%** | **3**, in three servers | **1** | 311 to 318 |
| Of tuning (4) | 88.9% | 91.7% | 10, in the four | 0 | 43 to 45 |

The program found the pool in the 28 servers, always in one file. 22 leave nothing outside the turns, and 6 leave one write.

The test that is lost (`hostel`, `law`) was examined once more in both arms, as the rule says, and it is lost again: it is not chance ([`data/again`](data/again)).

## 6. Verdict

1. **Does not hold**: 3 tests won, where 10 were asked for.
2. Holds: no server loses 3.
3. Holds: the exams take 2% longer.

**It is not taken.** The assistant expected 25 won and there are 3.

## 7. What it teaches

**The cause was real, and it was not the usual one.** E77 counted why ten servers lost tests *that their pairs passed*, and 12 of 44 were people pressing at the same time. But a list of what one arm lost and the other did not is a list of bad luck: it picks the servers in which that fault happened to be. In the other 24, almost every server already did it right. So a cause is not to be weighed in the servers in which it was found. The same holds for the other causes of that table, and first for the 9 tests of one line of daycare.

What is left to win is where [E72](../E72-how-much-is-chance/README.md) said: in what is lost in every build.
