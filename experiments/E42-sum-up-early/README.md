# E42: does a session that sums itself up early build the same for less?

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
