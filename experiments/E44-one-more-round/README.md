# E44: is a second round for each part worth it?

**Not taken: the second round brings nothing. 54.0% of the business arrives whole, against 54.8% without it, and what goes against the client nearly doubles.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 4. Results (2026-12-27)

[`data/marks.csv`](data/marks.csv). The marks of `plain` and `parts` are the ones of E41 and E43.

| Business | Whole, `short` | Whole, `second` | Rounds | Words of its order | Dollars |
| --- | --- | --- | --- | --- | --- |
| The largest | 39.5% | 41.9% | 14 | 5,116 | 0.19 |
| The second | 63.3% | 66.7% | 14 | 5,155 | 0.16 |
| The third | 61.7% | 53.3% | 12 | 3,287 | 0.11 |
| **Mean** | **54.8** | **54.0** | | | |

By the rule: at least 60.0, **no**. At most 15 rounds and 50 cents, yes. Not more against the client than 15, **no: 24**, and 13 for `short` with this same reader. **It is not taken.** The assistant expected 62%.

- The largest and the second gain 2 and 3 points, and the third loses 8. With one talk for each, that is the distance between two talks and not an effect.
- **Why it brings nothing, as a guess:** the second round asks the client to say no to what the workshop would decide. A client who is asked to approve approves, and what the workshop made up enters the order as if they had said it.
- What the long interview does and these two do not is to stay in a part until nothing is open. That costs rounds, and there does not seem to be a shorter way of writing the questions that saves them.

**What it chooses.** No more short interviews. The large business is told in the long one, which can be done in several sittings, or in the short one if the person does not want to give that time. Which of them builds the better application is seen by building.

## 5. Limits known before

The ones of E41 and E43. It is the third interview tried on the same three businesses, so what it gains can be fitted to them. If it is taken, it has to be seen again in another.
