# E44: is a second round for each part worth it?

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Haiku, simulated clients, the three large businesses of [E41](../E41-interview-by-parts/README.md) |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

With 8 rounds, the [short interview](../E43-short-interview-by-parts/README.md) keeps 42% of what the long one gains with 38 to 50. How much does it keep with 14?

## 2. Design

`--parts --short --second` of [`talk.mjs`](../../bench/line/talk.mjs). It is the short one, and after the client corrects a part there is one round more for it: at most eight things that are still open, each with the answer that the workshop would give, so that the client only has to say no. At most 14 rounds.

The same three clients and ideas, one talk for each, against the arms of E41 and E43, which are not repeated. A new reader marks the three new orders and, under new names, the three of the short one.

## 3. Rule, fixed now

The same as in E43: 60% of the gain of the long one in the mean of the three businesses (60.0 points whole), at most 15 rounds in each, less than 50 cents, and what goes against the client is not more than in the long one (15 in all). If it passes, it is the interview of the line for large businesses. If it does not, it is the short one or the long one, whichever builds the better application: that is a matter of building and not of reading.

**What the assistant expects:** 62%, just enough.

## 4. Limits known before

The ones of E41 and E43. It is the third interview tried on the same three businesses, so what it gains can be fitted to them. If it is taken, it has to be seen again in another.
