# E42: does a session that sums itself up early build the same for less?

**Taken. The same quality, 69.0 against 68.8, for 36% of the cost: 0.155 dollars for a server against 0.427. It takes half as long again.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses how a station of the line works |
| Scope | Claude Code with Haiku, Next.js, four businesses, orders that come from a simulated talk |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

Haiku charges five times as much for a call that reads more than 100,000 tokens. In the building sessions nearly every call does: from 6 of 18 to 60 of 70 calls in those looked at. The cause is one: in its third or fourth call the builder thinks some 70,000 tokens before it writes, and that thought stays in the conversation and is read again in every call that follows. The code and the order are much smaller.

If the session sums itself up when it gets to its smallest window, is the server as good, and how much less does it cost?

## 2. Design

| Arm | What changes |
| --- | --- |
| `order` | Nothing. They are the eight servers of [E38](../E38-house-standard/README.md) in its arm `order`, already built and examined |
| `early` | The same order, request, version and dependencies, with `CLAUDE_CODE_AUTO_COMPACT_WINDOW=100000` (`--window` of [`session.mjs`](../../bench/line/session.mjs)) |

Eight new servers, one for each order, judged by the same exams of rules and hazards.

**Limit known before:** the control is not built again. It was built the same day with the same version, but not alternating with these.

## 3. Rule, fixed now

- **It is taken** if the mean of the tests passed is at most 3 points below the one of `order` (68.8), and the mean cost is at most 70% of its cost (0.43 dollars).
- If it costs less but loses more than 3 points, the thought is worth its price: what is tried is that the builder writes its plan in a file before it sums up.
- If it does not cost less, the setting goes.

It is also counted how many times each session summed itself up and how many calls still went over 100,000.

**What the assistant expects:** the same quality within the noise, and half the cost.

## Results (2026-12-27)

Tests of rules and hazards passed, in each of the eight orders. The projects and their exams are in [`data/raw`](data/raw).

| Order | `order`: rules, hazards | Dollars | Minutes | `early`: rules, hazards | Dollars | Minutes |
| --- | --- | --- | --- | --- | --- | --- |
| salon 1 | 34 of 67, 19 of 28 | 0.402 | 9.9 | 34, 18 | 0.193 | 18.0 |
| salon 2 | 39 of 67, 20 of 28 | 0.648 | 14.1 | 37, 20 | 0.156 | 16.3 |
| payouts 1 | 40 of 54, 22 of 28 | 0.224 | 8.2 | 40, 21 | 0.144 | 14.4 |
| payouts 2 | 40 of 54, 22 of 28 | 0.383 | 9.7 | 40, 22 | 0.140 | 14.6 |
| lending 1 | 45 of 56, 22 of 28 | 0.473 | 11.5 | 45, 22 | 0.176 | 18.4 |
| lending 2 | 42 of 56, 23 of 28 | 0.581 | 12.1 | 42, 25 | 0.189 | 20.9 |
| marketplace 1 | 35 of 55, 21 of 28 | 0.339 | 9.4 | 35, 22 | 0.133 | 13.7 |
| marketplace 2 | 26 of 55, 21 of 28 | 0.365 | 10.2 | 26, 23 | 0.112 | 11.0 |
| **Mean** | **68.8%** | **0.427** | 10.6 | **69.0%** | **0.155** | 15.9 |

By the rule: at most 3 points below, yes, 0.2 above. At most 70% of the cost, yes, 36%. Each session summed itself up between 2 and 4 times, and no call went over 100,000 tokens. The assistant expected half the cost.

- **Minutes.** The eight new ones ran on other hours, some with other sessions beside them, and so 15.9 against 10.6 says that it is slower and not by how much.
- **The order decides.** Two sessions that work in different ways pass the same number of rules in seven of the eight orders. What an order does not say, nobody builds, and it is the same that [E49](../E49-one-builder/README.md) found from the other side.
- **What it does not say.** Whether it is so in a large application, where the sessions reach 360,000 tokens, nor when what is asked is to correct one that exists. There the saving would be larger and what is forgotten too. The setting goes into the line for servers like these, and it is tried in a large one before it is used there. `session.mjs` does not take it by itself until the repairs of [E39](../E39-show-it-to-the-client/README.md), that are running, are finished.
