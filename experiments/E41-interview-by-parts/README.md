# E41: does the interview grow with the business?

**Not decided yet: designed on 2026-12-27, with the talks running and before anybody has read an order.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Haiku, simulated clients, three large businesses that the owner of the project asked for |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

The [interview](../../bench/line/talk.mjs) was made with small businesses. With one that has 124 rules, more than three times those of the salon, it left an order of 1,504 words: the same length as for the salon. The model writes one order of one size, whatever the business. If the talk goes part by part ([`parts.mjs`](../../bench/line/parts.mjs)) and the order is written chapter by chapter, does more of the business reach it?

## 2. Design

| Arm | The interview |
| --- | --- |
| `plain` | As until now: one talk, one reading back, one order |
| `parts` | It gets to know the business whole, cuts it in parts, talks of each one and reads it back, and writes one chapter for each part |

Three businesses, one talk of each arm. The clients and the ideas are the same. For the largest there is a list of 124 rules, written before from the real product. For the other two, a list of 60 things that can be seen in use. A reader who does not know the arms marks for each one: whole, in part, or not there, and quotes the sentence.

## 3. Rule, fixed now

- **It is taken for large businesses** if the largest gains at least 10 points of rules whole, and neither of the other two loses.
- It must cost less than 50 cents for each talk, and the rounds that it asks from the client are published: a real person pays them with patience.

**What the assistant expects:** in the largest, from 30% to 45%.

## 4. Limits known before

- One talk of each kind.
- The client is a model with endless patience. A person will not answer thirty rounds in one sitting.
- The ideas and the orders belong to the owner and are not published.
