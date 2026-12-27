# E38: does a house standard give the builder what the client does not say?

**No. With the standard the servers pass 68.3% of the tests and without it 68.8%. It mends 26 tests and breaks 29. The standard is not taken. What the controls showed is worth more: told everything, the same builder passes 99%.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses how the second station of the line works |
| Scope | Claude Code with Haiku, Next.js, four businesses, orders that come from a simulated talk |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

The [line](../E34-first-whole-line/README.md) loses in the order and not in the builder. The [interview](../E37-say-what-is-free/README.md) takes to the order about three quarters of the decisions of a business, and hardly anything of how the software has to behave, because no client would say it. If every order carries a standard of the workshop with that, does the server come out more whole?

## 2. Design

| Arm | What the builder reads |
| --- | --- |
| `order` | The order that came out of the talk, and the technical annex |
| `house` | The same, and [the standard](../../bench/line/house/standard.md): the same thing twice, two at once, all or nothing, money, time, who, what comes in, what goes out, and to try the order line by line before finishing. One sentence more in the request |

- **Four businesses:** salon, payouts, lending and marketplace. **Two orders for each one,** from new talks with the plain interview and the client repaired. Each order is built twice, once in each arm: **16 servers in 8 pairs.** The arm that goes first alternates.
- **They are judged** by the exams of rules and hazards, and by the [rough treatment](../../bench/gauge-lab/rough/v2/kinds.md) that no business knows.
- **Each test has a nature,** written from the rules before anybody builds: own of the business, of the trade, of common sense, or of the software. The standard can only help with the last two.

## 3. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault, as in E34 | **First, each business is built once from an order that says everything.** If one of the four does not pass 95% of its two exams, the cause is looked for by somebody apart, and what is at fault in the material is put right and tried again before the 16 begin |
| The standard knows the answers | The assistant wrote it without having seen rules or exams of any business, only general names of what is usually lost. It says no figure of any business |
| The standard decides matters of the business, as the guide of E33 did | It says that the order and the annex win. What it breaks is counted: tests that pass in `order` and fail in `house` |
| Luck of the order | The two arms share it |

## 4. Rule, fixed now

It counts the tests of rules and hazards together, each server with its share.

- **The standard is taken** if the mean of `house` is at least 8 points above the one of `order`, `house` is better in at least 6 of the 8 pairs, the rough treatment is not worse, and it costs at most 1.5 times as much.
- If it gains but breaks more than 3% of what passed without it, what it breaks is taken out of the standard and it is tried again on other businesses.
- If it does not gain, the standard goes, and what is missing has to come from the client: the application is given to them with what was decided for them written down.
- **The line reaches its goal** (90% of the rules, as E34 asked) only if the mean of the rules in `house` does.

**What the assistant expects:** `order` 75%, `house` 82%. So it falls short by a point. The goal of 90% is not reached, because a quarter of the decisions of the business are still missing.

## 5. The controls (2026-12-27)

| Built from an order that says everything | Rules | Hazards | Dollars | Minutes |
| --- | --- | --- | --- | --- |
| Salon | 66 of 67 | 28 of 28 | 0.34 | 9.4 |
| Payments | 54 of 54 | 28 of 28 | 0.31 | 9.6 |
| Lending | 54 of 56 | 28 of 28 | 0.34 | 9.6 |
| Marketplace | 55 of 55 | 28 of 28 | 0.24 | 8.3 |

**341 of 344, 99%.** Each one passes 95%, so the material is taken as sound and the 16 begin. They also say what the station can do: when it is told everything, one session of Haiku for 30 cents builds a server that is nearly whole.

Changed before the 16 begin, the same for the two arms: the dependencies are already installed in the project, linked from one copy, because the disk does not hold one for each build. The controls had to install them. That the shared copy is the same at the end is checked.

## 6. Results (2026-12-27)

[`data/tests.csv`](data/tests.csv), [`data/builds.csv`](data/builds.csv), counted by [`data/score.py`](data/score.py).

| Order | `order` | `house` |
| --- | --- | --- |
| Lending 1 | 79.8 | 75.0 |
| Lending 2 | 77.4 | 73.8 |
| Marketplace 1 | 67.5 | 69.9 |
| Marketplace 2 | 56.6 | 63.9 |
| Payments 1 | 75.6 | 72.0 |
| Payments 2 | 75.6 | 72.0 |
| Salon 1 | 55.8 | 56.8 |
| Salon 2 | 62.1 | 63.2 |
| **Mean** | **68.8** | **68.3** |
| Only the rules | 65.4 | 64.0 |
| Dollars for each server | 0.43 | 0.38 |

By the rule: 8 points, no. 6 of 8 pairs, no, 4. Breaks 3% at most, no, 6.2%. **The standard goes.**

| Nature of the test | Tests | `order` | `house` |
| --- | --- | --- | --- |
| Own of the business | 152 | 41.4% | 42.8% |
| Of the trade | 184 | 65.2% | 63.0% |
| Common sense | 140 | 85.7% | 80.0% |
| Of the software | 212 | 79.2% | 82.5% |

- **It helps a little where it speaks, and spoils a little beside it.** In how the software behaves it mends 18 and breaks 11. In common sense it mends 2 and breaks 10.
- **The builder already did most of it by itself:** 79% of the behaviour of the software, without being told.
- **What is missing is of the business.** Of the 191 tests that fail in both arms, 147 are own of the business or of its trade.
- The assistant expected 75% and 82%. It was wrong in the gain, and too high in both.

**What it chooses.** By the rule, what is missing has to come from the client. It is what [E39](../E39-show-it-to-the-client/README.md) tries.

**Deviations.** The rough treatment was not run: the rule had already failed by three of its conditions and it could not change the decision. In `data/builds.csv` its columns are zero. One build, payments 2 in `order`, was cut by a restart of the machine and began again from nothing. During the last three builds other sessions worked in the same machine.

## 7. Limits known before

- The standard asks also to try everything before finishing. If it wins, it is not known which part does it.
- Two orders for each business are few.
- The annex exists for the exams. No real client brings one.
