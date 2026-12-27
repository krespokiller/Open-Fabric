# E41: does the interview grow with the business?

**Not taken as it is, although it nearly doubles what reaches the order. In the largest business the rules that arrive whole go from 27% to 54%. It costs more than the 50 cents of the rule, and asks between 38 and 50 rounds from the client, which no person would answer.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 4. Results (2026-12-27)

[`data/marks.csv`](data/marks.csv): one mark for each point, without its text.

| Business | Points | Whole, `plain` | Whole, `parts` | Rounds | Words of the order | Dollars |
| --- | --- | --- | --- | --- | --- | --- |
| The largest | 124 | 27% | **54%** | 8 → 38 | 1,504 → 8,378 | 0.04 → 0.52 |
| The second | 60 | 55% | **77%** | 9 → 47 | 1,521 → 15,129 | 0.04 → 0.62 |
| The third | 60 | 47% | **80%** | 11 → 50 | 1,554 → 10,880 | 0.05 → 0.68 |

By the rule: 10 points in the largest, yes, 27. None of the others loses, yes, they gain 22 and 33. Less than 50 cents, **no**. So it is not taken as it is.

- **What the interview does not ask, the order does not have.** The size of the order was the limit, and it can be moved.
- **It also brings more of what nobody asked for.** By the estimate of the reader, what is invented goes from between 16 and 23 requirements to between 19 and 95, and what goes against the client from between 0 and 6 to between 5 and 12.
- The assistant expected 45% in the largest. It was better than that.

**What it chooses.** The same cut in parts with a third of the rounds: [E43](../E43-short-interview-by-parts/README.md).

**Deviations.** The first launch ended with an error in two of the three talks: asked to cut the business in parts, the model went on talking with the client. The task now goes after the conversation, and it is asked again if the form is wrong. All three talks were made again with it and only these are counted. One reader marked everything once. The orders of a pair differ in length between 5 and 10 times, so the reader could guess the arm.

## 5. Limits known before

- One talk of each kind.
- The client is a model with endless patience. A person will not answer thirty rounds in one sitting.
- The ideas and the orders belong to the owner and are not published.
